import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export function SignUp() {
  const { user, signUp, loading } = useAuth()

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [checkEmail, setCheckEmail] = useState(false)

  if (loading) {
    return (
      <div className="page-loading" role="status">
        <span className="spinner" aria-hidden />
        Loading…
      </div>
    )
  }

  if (user) {
    return <Navigate to="/sessions" replace />
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    const { error: err } = await signUp(email.trim(), password, displayName.trim() || 'Reader')
    setSubmitting(false)
    if (err) {
      setError(err.message)
      return
    }
    setCheckEmail(true)
  }

  if (checkEmail) {
    return (
      <section className="auth-panel">
        <h1 className="page-title">Check your email</h1>
        <p className="page-subtitle">
          We sent a confirmation link if your project requires email confirmation. You can sign in
          once your account is active.
        </p>
        <Link to="/login" className="btn btn--primary">
          Go to sign in
        </Link>
      </section>
    )
  }

  return (
    <section className="auth-panel">
      <h1 className="page-title">Create your account</h1>
      <p className="page-subtitle">Pick a display name — other readers will see it in sessions.</p>

      <form className="form" onSubmit={handleSubmit}>
        {error && (
          <div className="form__error" role="alert">
            {error}
          </div>
        )}
        <label className="field">
          <span className="field__label">Display name</span>
          <input
            type="text"
            autoComplete="nickname"
            required
            minLength={1}
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="input"
            placeholder="e.g. Alex"
          />
        </label>
        <label className="field">
          <span className="field__label">Email</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input"
          />
        </label>
        <label className="field">
          <span className="field__label">Password</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
          />
        </label>
        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Join'}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </section>
  )
}
