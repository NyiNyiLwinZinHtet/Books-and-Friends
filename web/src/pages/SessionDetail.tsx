import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { ProgressBar } from '../components/ProgressBar'
import { getAvatarFallbackDataUrl } from '../lib/avatar'
import type { Message, MessageReaction, ReadingSession } from '../types/database'

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '🎉', '✨'] as const

type MemberRow = {
  completed_chapters: number
  user_id: string
  joined_at: string
  profiles:
    | { display_name: string; avatar_url: string | null }
    | { display_name: string; avatar_url: string | null }[]
    | null
}

function profileName(m: MemberRow): string {
  const p = m.profiles
  if (!p) return 'Reader'
  if (Array.isArray(p)) return p[0]?.display_name ?? 'Reader'
  return p.display_name
}

function profileAvatarUrl(m: MemberRow): string | null {
  const p = m.profiles
  if (!p) return null
  if (Array.isArray(p)) return p[0]?.avatar_url ?? null
  return p.avatar_url
}

type MessageWithMeta = Message & {
  display_name: string
  avatar_url: string | null
  reactions: MessageReaction[]
}

function formatTime(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function SessionDetail() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()

  const [session, setSession] = useState<ReadingSession | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [membership, setMembership] = useState<{ completed_chapters: number } | null>(null)
  const [members, setMembers] = useState<MemberRow[]>([])
  const [messages, setMessages] = useState<MessageWithMeta[]>([])
  const [body, setBody] = useState('')
  const [posting, setPosting] = useState(false)
  const [busy, setBusy] = useState(true)

  const isMember = membership !== null

  const loadMessages = useCallback(async (sessionId: string) => {
    const { data: msgs, error: mErr } = await supabase
      .from('messages')
      .select('id, session_id, user_id, body, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })

    if (mErr || !msgs?.length) {
      if (mErr) console.error(mErr)
      setMessages([])
      return
    }

    const userIds = [...new Set(msgs.map((m) => m.user_id))]
    const { data: profs } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url')
      .in('id', userIds)

    const nameMap = new Map(profs?.map((p) => [p.id, p.display_name]) ?? [])
    const avatarMap = new Map(profs?.map((p) => [p.id, p.avatar_url]) ?? [])

    const msgIds = msgs.map((m) => m.id)
    const { data: rx } = await supabase
      .from('message_reactions')
      .select('id, message_id, user_id, emoji')
      .in('message_id', msgIds)

    const byMessage = new Map<string, MessageReaction[]>()
    for (const r of rx ?? []) {
      const list = byMessage.get(r.message_id) ?? []
      list.push(r as MessageReaction)
      byMessage.set(r.message_id, list)
    }

    setMessages(
      msgs.map((m) => ({
        ...(m as Message),
        display_name: nameMap.get(m.user_id) ?? 'Reader',
        avatar_url: avatarMap.get(m.user_id) ?? null,
        reactions: byMessage.get(m.id) ?? [],
      }))
    )
  }, [])

  const loadSession = useCallback(async () => {
    if (!id || !user) return
    setLoadError(null)

    const { data: s, error: se } = await supabase
      .from('reading_sessions')
      .select('id, creator_id, title, author, chapter_count, created_at')
      .eq('id', id)
      .maybeSingle()

    if (se || !s) {
      setLoadError(se?.message ?? 'Session not found.')
      setSession(null)
      setBusy(false)
      return
    }

    setSession(s as ReadingSession)

    const { data: mem } = await supabase
      .from('session_members')
      .select('completed_chapters')
      .eq('session_id', id)
      .eq('user_id', user.id)
      .maybeSingle()

    setMembership(mem ? { completed_chapters: mem.completed_chapters } : null)

    const { data: memList, error: memErr } = await supabase
      .from('session_members')
      .select('completed_chapters, user_id, joined_at, profiles(display_name, avatar_url)')
      .eq('session_id', id)

    if (memErr) {
      console.error(memErr)
      setMembers([])
    } else {
      setMembers((memList as unknown as MemberRow[]) ?? [])
    }

    if (mem) {
      await loadMessages(id)
    } else {
      setMessages([])
    }

    setBusy(false)
  }, [id, user, loadMessages])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBusy(true)
    void loadSession()
  }, [loadSession])

  useEffect(() => {
    if (!id || !isMember) return

    const channel = supabase
      .channel(`messages:${id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `session_id=eq.${id}`,
        },
        () => void loadMessages(id)
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [id, isMember, loadMessages])

  async function handleJoin() {
    if (!id || !user) return
    setLoadError(null)
    const { error } = await supabase.from('session_members').insert({
      session_id: id,
      user_id: user.id,
    })
    if (error) {
      setLoadError(error.message)
      return
    }
    setMembership({ completed_chapters: 0 })
    await loadSession()
    if (id) await loadMessages(id)
  }

  async function handleLeave() {
    if (!id || !user) return
    const { error } = await supabase
      .from('session_members')
      .delete()
      .eq('session_id', id)
      .eq('user_id', user.id)
    if (error) {
      setLoadError(error.message)
      return
    }
    setMembership(null)
    setMessages([])
  }

  async function updateProgress(value: number) {
    if (!id || !user || !session) return
    const v = Math.max(0, Math.min(session.chapter_count, Math.floor(value)))
    const { error } = await supabase
      .from('session_members')
      .update({ completed_chapters: v })
      .eq('session_id', id)
      .eq('user_id', user.id)

    if (error) {
      setLoadError(error.message)
      return
    }
    setMembership({ completed_chapters: v })
    setMembers((prev) =>
      prev.map((m) =>
        m.user_id === user.id ? { ...m, completed_chapters: v } : m
      )
    )
  }

  async function handlePost(e: FormEvent) {
    e.preventDefault()
    if (!id || !user || !body.trim()) return
    setPosting(true)
    const { error } = await supabase.from('messages').insert({
      session_id: id,
      user_id: user.id,
      body: body.trim(),
    })
    setPosting(false)
    if (error) {
      setLoadError(error.message)
      return
    }
    setBody('')
    await loadMessages(id)
  }

  async function toggleReaction(messageId: string, emoji: string) {
    if (!user) return
    const msg = messages.find((m) => m.id === messageId)
    const existing = msg?.reactions.find((r) => r.user_id === user.id && r.emoji === emoji)

    if (existing) {
      const { error } = await supabase.from('message_reactions').delete().eq('id', existing.id)
      if (error) {
        setLoadError(error.message)
        return
      }
    } else {
      const { error } = await supabase.from('message_reactions').insert({
        message_id: messageId,
        user_id: user.id,
        emoji,
      })
      if (error) {
        setLoadError(error.message)
        return
      }
    }
    if (id) await loadMessages(id)
  }

  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => a.joined_at.localeCompare(b.joined_at))
  }, [members])

  if (!user) {
    return (
      <p className="page-subtitle">
        <Link to="/login">Sign in</Link> to view this session.
      </p>
    )
  }

  if (busy) {
    return (
      <div className="page-loading" role="status">
        <span className="spinner" aria-hidden />
        Loading…
      </div>
    )
  }

  if (loadError && !session) {
    return (
      <div className="banner banner--error" role="alert">
        {loadError}
      </div>
    )
  }

  if (!session) return null

  return (
    <article className="session-detail">
      <nav className="breadcrumb">
        <Link to="/sessions">← All sessions</Link>
      </nav>

      <header className="session-detail__head">
        <h1 className="page-title">{session.title}</h1>
        <p className="session-detail__author">by {session.author}</p>
        <p className="session-detail__chapters">{session.chapter_count} chapters</p>
      </header>

      {loadError && (
        <div className="banner banner--error" role="alert">
          {loadError}
        </div>
      )}

      {!isMember && (
        <div className="join-panel">
          <p>
            Join this session to track your progress and join the discussion.
            {members.length > 0 && (
              <>
                {' '}
                <strong>{members.length}</strong> {members.length === 1 ? 'reader has' : 'readers have'}{' '}
                already joined.
              </>
            )}
          </p>
          <button type="button" className="btn btn--primary" onClick={() => void handleJoin()}>
            Join session
          </button>
        </div>
      )}

      {isMember && membership && (
        <>
          <section className="panel" aria-labelledby="progress-heading">
            <h2 id="progress-heading" className="panel__title">
              Your progress
            </h2>
            <ProgressBar
              completed={membership.completed_chapters}
              total={session.chapter_count}
            />
            <label className="field progress-slider">
              <span className="field__label">Chapters completed</span>
              <input
                type="range"
                min={0}
                max={session.chapter_count}
                value={membership.completed_chapters}
                onChange={(e) => void updateProgress(Number(e.target.value))}
                className="range"
              />
            </label>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => void handleLeave()}>
              Leave session
            </button>
          </section>

          <section className="panel" aria-labelledby="readers-heading">
            <h2 id="readers-heading" className="panel__title">
              Readers
            </h2>
            <ul className="reader-list">
              {sortedMembers.map((m) => {
                const avatarUrl = profileAvatarUrl(m)
                const avatarSrc = avatarUrl ?? getAvatarFallbackDataUrl(m.user_id)
                return (
                  <li key={m.user_id} className="reader-list__item">
                    <div className="reader-list__name-row">
                      <img
                        className="reader-list__avatar"
                        src={avatarSrc}
                        alt={`${profileName(m)} avatar`}
                      />
                      <span className="reader-list__name">
                        {profileName(m)}
                        {m.user_id === user.id ? ' (you)' : ''}
                      </span>
                    </div>
                    <ProgressBar
                      completed={m.completed_chapters}
                      total={session.chapter_count}
                      label=""
                    />
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="panel thread" aria-labelledby="thread-heading">
            <h2 id="thread-heading" className="panel__title">
              Discussion
            </h2>

            <ul className="thread__list">
              {messages.map((m) => (
                <li key={m.id} className="thread__msg">
                  <div className="thread__msg-head">
                    <div className="thread__author">
                      <img
                        className="thread__avatar"
                        src={m.avatar_url ?? getAvatarFallbackDataUrl(m.user_id)}
                        alt={`${m.display_name} avatar`}
                      />
                      <span className="thread__name">{m.display_name}</span>
                    </div>
                    <time className="thread__time" dateTime={m.created_at}>
                      {formatTime(m.created_at)}
                    </time>
                  </div>
                  <p className="thread__body">{m.body}</p>
                  <div className="reactions">
                    <div className="reactions__row" aria-label="React">
                      {REACTION_EMOJIS.map((emoji) => {
                        const mine = m.reactions.some(
                          (r) => r.user_id === user.id && r.emoji === emoji
                        )
                        const count = m.reactions.filter((r) => r.emoji === emoji).length
                        return (
                          <button
                            key={emoji}
                            type="button"
                            className={`reaction-btn ${mine ? 'reaction-btn--active' : ''}`}
                            onClick={() => void toggleReaction(m.id, emoji)}
                            aria-pressed={mine}
                          >
                            <span aria-hidden>{emoji}</span>
                            {count > 0 && <span className="reaction-btn__count">{count}</span>}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {messages.length === 0 && (
              <p className="thread__empty">No messages yet. Say hello to your fellow readers.</p>
            )}

            <form className="composer" onSubmit={handlePost}>
              <label className="field">
                <span className="visually-hidden">Message</span>
                <textarea
                  className="input textarea"
                  rows={3}
                  placeholder="Share a thought about the book…"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={8000}
                />
              </label>
              <button type="submit" className="btn btn--primary" disabled={posting || !body.trim()}>
                {posting ? 'Sending…' : 'Post'}
              </button>
            </form>
          </section>
        </>
      )}
    </article>
  )
}
