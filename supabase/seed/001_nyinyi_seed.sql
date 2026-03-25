-- Seed data for Books & Friends
-- User: nyinyi@gmail.com
--
-- 1) Sets display name (edit below if you want a different name).
-- 2) Inserts sample reading sessions + messages only if this user has no sessions yet
--    (safe to run multiple times; second run only re-applies the display name).
--
-- Run in: Supabase Dashboard → SQL Editor

-- ---------------------------------------------------------------------------
-- Display name — change 'Nyinyi' here if you want something else
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  uid uuid := (SELECT id FROM auth.users WHERE email = 'nyinyi@gmail.com' LIMIT 1);
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'No auth user with email nyinyi@gmail.com. Create the account in the app first.';
  END IF;

  UPDATE public.profiles
  SET
    display_name = 'Nyinyi',
    updated_at = now()
  WHERE id = uid;
END $$;

-- ---------------------------------------------------------------------------
-- Sample sessions + messages (only when this user has zero sessions)
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  uid uuid := (SELECT id FROM auth.users WHERE email = 'nyinyi@gmail.com' LIMIT 1);
  sid1 uuid;
  sid2 uuid;
  mid uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'No auth user with email nyinyi@gmail.com.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.reading_sessions WHERE creator_id = uid) THEN
    RAISE NOTICE 'Skipping seed sessions: user already has reading sessions.';
    RETURN;
  END IF;

  INSERT INTO public.reading_sessions (creator_id, title, author, chapter_count)
  VALUES (uid, 'The Left Hand of Darkness', 'Ursula K. Le Guin', 20)
  RETURNING id INTO sid1;

  INSERT INTO public.reading_sessions (creator_id, title, author, chapter_count)
  VALUES (uid, 'Pride and Prejudice', 'Jane Austen', 61)
  RETURNING id INTO sid2;

  -- Creator is already a member via trigger; set progress on first session
  UPDATE public.session_members
  SET completed_chapters = 5
  WHERE session_id = sid1 AND user_id = uid;

  INSERT INTO public.messages (session_id, user_id, body)
  VALUES
    (sid1, uid, 'First discussion post — loving the worldbuilding so far.'),
    (sid1, uid, 'Finished chapter 5; the journey is getting intense.');

  INSERT INTO public.messages (session_id, user_id, body)
  VALUES (sid2, uid, 'Starting a classic re-read. Taking it a few chapters at a time.');

  SELECT id INTO mid
  FROM public.messages
  WHERE session_id = sid1
  ORDER BY created_at ASC
  LIMIT 1;

  IF mid IS NOT NULL THEN
    INSERT INTO public.message_reactions (message_id, user_id, emoji)
    VALUES (mid, uid, '❤️')
    ON CONFLICT (message_id, user_id, emoji) DO NOTHING;
  END IF;

  RAISE NOTICE 'Seed complete: 2 sessions, messages, and profile display name.';
END $$;
