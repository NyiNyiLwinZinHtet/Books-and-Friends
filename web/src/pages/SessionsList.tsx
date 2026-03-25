import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { ReadingSession } from '../types/database'

type SessionRow = ReadingSession & {
  session_members?: { count: number }[]
}

export function SessionsList() {
  const [sessions, setSessions] = useState<SessionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    const { data, error: err } = await supabase
      .from('reading_sessions')
      .select('id, title, author, chapter_count, created_at, creator_id, session_members(count)')
      .order('created_at', { ascending: false })

    if (err) {
      setError(err.message)
      setSessions([])
    } else {
      setSessions((data as SessionRow[]) ?? [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  if (loading) {
    return (
      <div className="page-loading" role="status">
        <span className="spinner" aria-hidden />
        Loading sessions…
      </div>
    )
  }

  return (
    <section className="sessions-page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Reading sessions</h1>
          <p className="page-subtitle">Browse public sessions and join the ones you like.</p>
        </div>
        <Link to="/sessions/new" className="btn btn--primary">
          New session
        </Link>
      </header>

      {error && (
        <div className="banner banner--error" role="alert">
          {error}
        </div>
      )}

      {sessions.length === 0 && !error ? (
        <div className="empty-state">
          <p>No sessions yet. Be the first to start one.</p>
          <Link to="/sessions/new" className="btn btn--secondary">
            Create a session
          </Link>
        </div>
      ) : (
        <ul className="session-grid">
          {sessions.map((s) => {
            const count = s.session_members?.[0]?.count ?? 0
            return (
              <li key={s.id}>
                <Link to={`/sessions/${s.id}`} className="session-card">
                  <h2 className="session-card__title">{s.title}</h2>
                  <p className="session-card__author">by {s.author}</p>
                  <p className="session-card__meta">
                    {s.chapter_count} chapters · {count} {count === 1 ? 'reader' : 'readers'}
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
