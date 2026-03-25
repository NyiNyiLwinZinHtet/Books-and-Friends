-- Books & Friends — initial schema (run in Supabase SQL Editor or via CLI)
-- Requires: auth.users (Supabase Auth)

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  updated_at timestamptz default now()
);

create table public.reading_sessions (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  author text not null,
  chapter_count int not null check (chapter_count > 0),
  created_at timestamptz default now()
);

create table public.session_members (
  session_id uuid not null references public.reading_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  completed_chapters int not null default 0 check (completed_chapters >= 0),
  joined_at timestamptz default now(),
  primary key (session_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.reading_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) > 0 and char_length(body) <= 8000),
  created_at timestamptz default now()
);

create table public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 32),
  unique (message_id, user_id, emoji)
);

create index idx_messages_session_created on public.messages (session_id, created_at desc);
create index idx_message_reactions_message on public.message_reactions (message_id);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
      split_part(new.email, '@', 1),
      'Reader'
    )
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.add_creator_as_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.session_members (session_id, user_id, completed_chapters)
  values (new.id, new.creator_id, 0);
  return new;
end;
$$;

drop trigger if exists after_reading_session_insert on public.reading_sessions;
create trigger after_reading_session_insert
  after insert on public.reading_sessions
  for each row execute procedure public.add_creator_as_member();

create or replace function public.enforce_completed_chapters_cap()
returns trigger
language plpgsql
as $$
declare
  cap int;
begin
  select chapter_count into cap
  from public.reading_sessions
  where id = new.session_id;
  if new.completed_chapters > cap then
    raise exception 'completed_chapters cannot exceed chapter_count';
  end if;
  return new;
end;
$$;

drop trigger if exists session_members_completed_check on public.session_members;
create trigger session_members_completed_check
  before insert or update on public.session_members
  for each row execute procedure public.enforce_completed_chapters_cap();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.reading_sessions enable row level security;
alter table public.session_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;

-- profiles
create policy "profiles_select_authenticated"
  on public.profiles for select to authenticated using (true);

create policy "profiles_insert_own"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (auth.uid() = id);

-- reading_sessions (all public in v1)
create policy "reading_sessions_select"
  on public.reading_sessions for select to authenticated using (true);

create policy "reading_sessions_insert"
  on public.reading_sessions for insert to authenticated
  with check (auth.uid() = creator_id);

-- session_members
create policy "session_members_select"
  on public.session_members for select to authenticated using (true);

create policy "session_members_insert"
  on public.session_members for insert to authenticated
  with check (auth.uid() = user_id);

create policy "session_members_update_own"
  on public.session_members for update to authenticated
  using (auth.uid() = user_id);

create policy "session_members_delete_own"
  on public.session_members for delete to authenticated
  using (auth.uid() = user_id);

-- messages (members only)
create policy "messages_select_member"
  on public.messages for select to authenticated
  using (
    exists (
      select 1 from public.session_members m
      where m.session_id = messages.session_id and m.user_id = auth.uid()
    )
  );

create policy "messages_insert_member"
  on public.messages for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.session_members m
      where m.session_id = messages.session_id and m.user_id = auth.uid()
    )
  );

-- message_reactions (members only)
create policy "message_reactions_select"
  on public.message_reactions for select to authenticated
  using (
    exists (
      select 1 from public.messages msg
      join public.session_members sm
        on sm.session_id = msg.session_id and sm.user_id = auth.uid()
      where msg.id = message_reactions.message_id
    )
  );

create policy "message_reactions_insert"
  on public.message_reactions for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.messages msg
      join public.session_members sm
        on sm.session_id = msg.session_id and sm.user_id = auth.uid()
      where msg.id = message_reactions.message_id
    )
  );

create policy "message_reactions_delete_own"
  on public.message_reactions for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Realtime (optional — enables live message updates in the web app)
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.messages;
