# Books & Friends — Project Specification

**Version:** 1.0 (MVP scope)  
**Last updated:** 2026-03-25  

---

## 1. Product overview

| Field | Detail |
|--------|--------|
| **Name** | Books & Friends |
| **Description** | Anyone can register. Members create **reading sessions** for a **single book** (title, author, chapters). Others can join, submit **chapter-based progress** shown as a **progress bar**, and discuss in **one flat thread** per session. Members can **react to comments** with **multiple emoji**. |
| **Platforms** | Web app and mobile app (feature parity for MVP). |
| **Backend** | Supabase (Postgres, Auth; Realtime optional for live thread updates). |

---

## 2. MVP scope — explicit exclusions

The following are **out of scope for version 1**:

| Item | Notes |
|------|--------|
| **Notifications** | No push, email, or in-app notification system. |
| **Search** | No global or in-session search. |
| **Session host privileges** | No extra permissions for the host beyond creating the session (see §4.2). Host cannot moderate, edit session metadata after create, or remove members in v1 unless specified later. |
| **Private sessions** | **Deferred to next version.** v1 sessions are **public** only (see §4.2). |
| **Paged progress** | Progress is **by chapter count only**, not pages. |
| **Threading** | Discussion is **flat** only (no replies to messages). |
| **Multiple books per session** | **Not supported.** Each session represents exactly **one book**. |

---

## 3. User roles

| Role | Capabilities |
|------|----------------|
| **Guest** | Authentication flows only; no session data until registered. |
| **Member** | Register, create sessions, join sessions from browse flows, update own progress, post in flat thread, react to others’ messages. |

---

## 4. Functional requirements

### 4.1 Authentication and profiles

- Sign up, sign in, sign out; password reset if using email/password.
- Profile fields: at minimum **display name**; **avatar** optional.
- Implementation: Supabase Auth (exact providers—email, OAuth—left to implementation; document in ADR if needed).

### 4.2 Reading sessions

**Data model (conceptual)**

- **One book per session:** `title`, `author`, and **chapters** as a defined list (e.g. count `N` with ordered labels Chapter 1…N, or stored chapter metadata as needed for display).
- **Visibility (v1):** All sessions are **public**. Any member can discover them via **non-search** browse/list UIs (see §4.6). **Private sessions** (invite-only, link/code join, hidden from browse) are **out of scope for v1** — see §9.

**Create**

- Host provides: book **title**, **author**, and **chapter** definition (count and/or labels). No visibility toggle in v1.

**Join / leave**

- Members join from browse flows (and may open a session by URL/deep link if the app supports it).
- Leave removes membership; message and reaction retention policy: **keep history** (default) unless legal/privacy requires otherwise.

**Session host (v1)**

- No additional permissions: host is a normal member who created the session. No edit-session, no kick, no pin messages in v1.

### 4.3 Progress

- **Unit:** **Chapters completed** (or current chapter index) relative to total chapters — **not pages**.
- **UI:** **Progress bar** reflecting chapter completion (e.g. “3 / 12 chapters” aligned with the bar).
- **Visibility:** Other participants in the same session can see each member’s progress (typical book-club behavior; document if changed).

### 4.4 Discussion (flat thread)

- **Single thread per session:** chronological list of messages.
- **Flat:** No reply-to-message threading; each post is top-level only.
- Message content: text (formatting: plain or minimal markdown—implementation choice).

### 4.5 Reactions

- Members may attach **multiple emoji reactions** to a **comment** (message).
- **Data rule:** A given user may add **more than one** reaction on the same message (e.g. ❤️ and 👍); duplicate same emoji by same user on same message should be prevented (one row per `(message_id, user_id, emoji)` or equivalent).

### 4.6 Discovery (no search)

- **No search** in v1.
- Sessions appear in **non-search** browse/list UIs (e.g. paginated “explore” list). All sessions are public in v1.

---

## 5. Non-functional requirements

| Area | Requirement |
|------|-------------|
| **Security** | Row Level Security (RLS) on all tables; enforce session membership for reading/writing session data, messages, reactions, and progress. |
| **Privacy** | v1: authenticated access to session content per RLS (membership rules for posting/progress); no private-session model until next version. |
| **Performance** | Paginate message lists; index by `session_id` and `created_at`. |
| **Accessibility** | Reasonable defaults for web (keyboard, semantics) and mobile (screen readers where feasible). |

---

## 6. Technical architecture (Supabase)

**Suggested tables (illustrative)**

- `profiles` — `user_id`, display name, avatar URL, …
- `reading_sessions` — `id`, `creator_id`, `title`, `author`, `chapter_count` or `chapters` JSON, timestamps. *(Optional later: `visibility`, `access_code` / join token when private sessions ship.)*
- `session_members` — `session_id`, `user_id`, `chapters_completed` (or `current_chapter`), `joined_at`.
- `messages` — `session_id`, `user_id`, `body`, `created_at` (no `parent_id` for v1 flat model).
- `message_reactions` — `message_id`, `user_id`, `emoji`, unique `(message_id, user_id, emoji)`.

**Optional:** Supabase Realtime on `messages` for live updates without notifications (still no notification product in v1).

---

## 7. Web and mobile

- **Parity:** Same features: auth, sessions, progress bar, flat thread, multi-emoji reactions, public sessions only, no search, no notifications.
- **Mobile:** Follow platform store rules (e.g. Apple Sign-In if other third-party login is offered)—document during implementation.

---

## 8. User flows (MVP)

1. Register → create session (title, author, chapters).
2. Browse sessions (no search) → join → set progress → see progress bar update.
3. Open session → read flat thread → post message → react with multiple emoji on others’ messages.

---

## 9. Future considerations (not v1)

- **Private sessions** — Host chooses public/private; private sessions hidden from browse; join via invite link or session code (exact mechanism TBD).
- Notifications, search, threaded replies, host moderation, page-based progress, multiple books per session.

---

## 10. Open implementation details (non-blocking for spec)

- Whether “browse sessions” is a dedicated screen vs minimal entry points.
- Rich text vs plain text for messages.
- For a future **private sessions** release: join mechanism (opaque ID in URL vs short code), RLS and listing behavior.

---
## 11. Current Supabase Setup (MVP context)

**Supabase Project**

- URL: `https://mdqcneenvabauunkevnj.supabase.co`

**Web App Environment**

- File: `web/.env`
- Variables:
  - `VITE_SUPABASE_URL=https://mdqcneenvabauunkevnj.supabase.co`
  - `VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_oUGnSA4sQFlCWjlpyV8jmA_Kc19ghK0`

**Database Schema / RLS**

- Run once (Supabase SQL Editor): `supabase/migrations/001_initial_schema.sql`
- Includes:
  - `profiles`, `reading_sessions`, `session_members`, `messages`, `message_reactions`
  - RLS policies for authenticated access (members can read/write session data)
  - Triggers:
    - New auth user -> creates `profiles` row
    - New session -> adds creator to `session_members`
  - Chapter cap enforcement for `completed_chapters`

**Optional seed**

- `supabase/seed/001_nyinyi_seed.sql` (updates display name and adds example sessions/messages for the `nyinyi@gmail.com` account)
