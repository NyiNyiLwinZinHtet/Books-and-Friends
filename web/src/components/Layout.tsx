import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarFallbackDataUrl } from '../lib/avatar'

export function Layout() {
  const { user, profile, signOut } = useAuth()

  return (
    <div className="layout">
      <header className="site-header">
        <div className="site-header__inner">
          <Link to="/" className="brand">
            <span className="brand__mark" aria-hidden>
              📚
            </span>
            <span className="brand__text">Books & Friends</span>
          </Link>

          <nav className="nav" aria-label="Main">
            {user ? (
              <>
                <NavLink
                  to="/sessions"
                  className={({ isActive }) =>
                    'nav__link' + (isActive ? ' nav__link--active' : '')
                  }
                >
                  Sessions
                </NavLink>
                <NavLink
                  to="/sessions/new"
                  className={({ isActive }) =>
                    'nav__link nav__link--cta' + (isActive ? ' nav__link--active' : '')
                  }
                >
                  New session
                </NavLink>
                <div className="user-menu">
                  <Link to="/profile" className="user-menu__link">
                    <div className="user-menu__avatar-wrap" aria-hidden>
                      <img
                        className="user-menu__avatar-img"
                        src={profile?.avatar_url ?? getAvatarFallbackDataUrl(user.id)}
                        alt=""
                      />
                    </div>
                    <span className="user-menu__name">
                      {profile?.display_name ?? user.email ?? 'Member'}
                    </span>
                  </Link>
                  <button type="button" className="btn btn--ghost" onClick={() => void signOut()}>
                    Sign out
                  </button>
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className="nav__link">
                  Sign in
                </Link>
                <Link to="/signup" className="nav__link nav__link--cta">
                  Join
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <p>Read together — one chapter at a time.</p>
      </footer>
    </div>
  )
}
