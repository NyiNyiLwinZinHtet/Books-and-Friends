# Supabase setup (Books & Friends web app)

Do these steps **once per Supabase project** before relying on the Vite app.

---

## 1. Project keys (already in your `.env`)

In **Project Settings → API**:

- **Project URL** → matches `VITE_SUPABASE_URL` in `web/.env`.
- **Publishable key** (`sb_publishable_…`) → matches `VITE_SUPABASE_PUBLISHABLE_KEY`.

No extra keys are required for the current client-only app.

---

## 2. Authentication URLs (required for local dev)

In **Authentication → URL Configuration**:

| Setting | Suggested value (local dev) |
|--------|-----------------------------|
| **Site URL** | `http://localhost:5173` |
| **Redirect URLs** | Add `http://localhost:5173` and `http://localhost:5173/**` |

When you deploy, add your production origin the same way (e.g. `https://yourdomain.com`).

---

## 3. Email sign-in (recommended for development)

In **Authentication → Providers → Email**:

- Leave **Email** enabled.
- For faster testing, you can turn **off** “Confirm email” so users can sign in immediately after sign-up. Turn it back **on** before production.

---

## 4. Run the database script (required)

1. Open **SQL Editor** in the Supabase dashboard.
2. Open the file **`supabase/migrations/001_initial_schema.sql`** in this repo (same folder as this doc).
3. Copy **the entire file** into a new query.
4. Click **Run**.

This creates tables, triggers (new user → profile, new session → creator as member, chapter cap), Row Level Security policies, and registers `messages` for Realtime.

### If the last line fails

If you see an error like *“already member of publication”* for:

```sql
alter publication supabase_realtime add table public.messages;
```

then Realtime is already set up for that table — you can **ignore** or delete that line and continue. The rest of the schema will already have applied if you ran the script in one go; if not, fix the earlier error and re-run from a clean state (see below).

### If you need to re-run from scratch (dev only)

Only on a **throwaway** project or after dropping objects manually — there is no “down” migration in this repo. For a brand-new empty project, running `001_initial_schema.sql` once is enough.

---

## 5. Quick checks after SQL runs

In **SQL Editor**, run:

```sql
select tablename from pg_tables where schemaname = 'public' order by tablename;
```

You should see at least: `message_reactions`, `messages`, `profiles`, `reading_sessions`, `session_members`.

Optional:

```sql
select * from pg_policies where schemaname = 'public' order by tablename, policyname;
```

You should see multiple policies per table (RLS enabled).

---

## 6. Start the web app

From the `web` folder:

```bash
npm install
npm run dev
```

Sign up, create a session, join from another account (or another browser), post a message, and move the chapter slider — all of that should work against this schema.

---

## Summary checklist

- [ ] API URL + publishable key match `web/.env`
- [ ] Site URL + redirect URLs include `http://localhost:5173`
- [ ] Email provider configured; confirm-email disabled for dev if you want
- [ ] Full `001_initial_schema.sql` executed successfully in SQL Editor
- [ ] `npm run dev` in `web` and smoke-test auth + sessions
