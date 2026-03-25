import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export function Home() {
  const { user, loading } = useAuth()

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

  return (
    <section className="hero">
      <p className="eyebrow">Books & Friends</p>
      <h1 className="hero__title">Read together, one chapter at a time.</h1>
      <p className="hero__lead">
        Start a reading session for any book, track chapter progress with a simple progress bar, and
        chat in a single thread with reactions — no noise, just the story and your friends.
      </p>
      <div className="hero__actions">
        <Link to="/signup" className="btn btn--primary">
          Create an account
        </Link>
        <Link to="/login" className="btn btn--secondary">
          Sign in
        </Link>
      </div>
    </section>
  )
}
