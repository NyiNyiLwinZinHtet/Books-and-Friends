import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

export function SessionCreate() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [chapterCount, setChapterCount] = useState(12)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setError(null)
    const n = Math.floor(Number(chapterCount))
    if (!Number.isFinite(n) || n < 1 || n > 999) {
      setError('Chapter count must be between 1 and 999.')
      return
    }

    setSubmitting(true)
    const { data, error: err } = await supabase
      .from('reading_sessions')
      .insert({
        creator_id: user.id,
        title: title.trim(),
        author: author.trim(),
        chapter_count: n,
      })
      .select('id')
      .single()

    setSubmitting(false)

    if (err) {
      setError(err.message)
      return
    }

    if (data?.id) {
      navigate(`/sessions/${data.id}`)
    }
  }

  return (
    <section className="session-create">
      <h1 className="page-title">New reading session</h1>
      <p className="page-subtitle">One book per session — set how many chapters it has.</p>

      <form className="form form--narrow" onSubmit={handleSubmit}>
        {error && (
          <div className="form__error" role="alert">
            {error}
          </div>
        )}
        <label className="field">
          <span className="field__label">Book title</span>
          <input
            className="input"
            required
            maxLength={500}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="The Left Hand of Darkness"
          />
        </label>
        <label className="field">
          <span className="field__label">Author</span>
          <input
            className="input"
            required
            maxLength={300}
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Ursula K. Le Guin"
          />
        </label>
        <label className="field">
          <span className="field__label">Number of chapters</span>
          <input
            className="input"
            type="number"
            min={1}
            max={999}
            required
            value={chapterCount}
            onChange={(e) => setChapterCount(Number(e.target.value))}
          />
        </label>
        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? 'Creating…' : 'Start session'}
        </button>
      </form>
    </section>
  )
}
