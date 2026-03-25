import { useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import { getAvatarFallbackDataUrl } from '../lib/avatar'

export function Profile() {
  const { user, profile, loading, updateAvatar, signOut } = useAuth()
  const { theme, setTheme } = useTheme()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [avatarDraftUrl, setAvatarDraftUrl] = useState<string | null>(null)

  if (loading) {
    return (
      <div className="page-loading" role="status" aria-live="polite">
        <span className="spinner" aria-hidden />
        Loading…
      </div>
    )
  }

  if (!user || !profile) {
    return (
      <section className="profile-page">
        <h1 className="page-title">Profile</h1>
        <p className="page-subtitle">Sign in to view your profile.</p>
        <div className="banner banner--error" role="alert">
          Profile not found.
        </div>
        <Link to="/login" className="btn btn--secondary">
          Go to sign in
        </Link>
      </section>
    )
  }

  const displayName = profile.display_name ?? 'Reader'
  const avatarUrl = avatarDraftUrl ?? profile.avatar_url ?? getAvatarFallbackDataUrl(user.id)

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    setError(null)
    setAvatarDraftUrl(null)

    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file.')
      return
    }

    // Small UX improvement: show the chosen file immediately while it uploads.
    const draftUrl = URL.createObjectURL(file)
    setAvatarDraftUrl(draftUrl)

    setUploading(true)
    const { error: uploadError } = await updateAvatar(file)
    setUploading(false)

    URL.revokeObjectURL(draftUrl)
    if (uploadError) setError(uploadError.message)
  }

  return (
    <section className="profile-page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Your profile</h1>
          <p className="page-subtitle">Update your display info used across reading sessions.</p>
        </div>
      </header>

      {error && (
        <div className="banner banner--error" role="alert">
          {error}
        </div>
      )}

      <div className="profile-card">
        <div className="profile-card__top">
          <div className="profile-avatar">
            <img className="profile-avatar__img" src={avatarUrl} alt={`${displayName} avatar`} />
          </div>

          <div className="profile-card__meta">
            <div className="profile-card__name">{displayName}</div>
            <div className="profile-card__email">{user.email}</div>
            {profile.updated_at && (
              <div className="profile-card__updated">
                Updated {new Date(profile.updated_at).toLocaleDateString()}
              </div>
            )}
          </div>
        </div>

        <label className="field">
          <span className="field__label">Profile avatar</span>
          <input
            type="file"
            accept="image/*"
            className="input"
            onChange={handleAvatarChange}
            disabled={uploading}
          />
        </label>

        <div className="profile-card__actions">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={uploading}
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </div>
      </div>

      <section className="settings-card" aria-labelledby="settings-heading">
        <h2 id="settings-heading" className="settings-card__title">
          Settings
        </h2>

        <div className="settings-row">
          <div className="settings-row__label">Theme</div>
          <div className="theme-toggle" role="group" aria-label="Theme">
            <button
              type="button"
              className={
                'theme-toggle__btn' + (theme === 'light' ? ' theme-toggle__btn--active' : '')
              }
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
            >
              Light
            </button>
            <button
              type="button"
              className={
                'theme-toggle__btn' + (theme === 'dark' ? ' theme-toggle__btn--active' : '')
              }
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
            >
              Dark
            </button>
          </div>
        </div>
      </section>
    </section>
  )
}

