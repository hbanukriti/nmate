import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [hasPoolUpdate, setHasPoolUpdate] = useState(false)

  useEffect(() => {
    if (!user) { setHasPoolUpdate(false); return }
    api.get('/pools/mine')
      .then(r => setHasPoolUpdate(r.data.some(p => p.status === 'pending_vote')))
      .catch(() => {})
  }, [user])

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const isLister = user?.role === 'lister' || user?.role === 'both'

  return (
    <nav style={{
      background: '#fff',
      borderBottom: '0.5px solid #E0DED8',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      <div className="page-container" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: '60px',
      }}>
        <Link to="/" style={{
          fontSize: '20px',
          fontWeight: '600',
          color: 'var(--sage-800)',
          letterSpacing: '-0.3px',
        }}>
          NestMate
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '28px' }}>
          <Link to="/listings" style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
            Browse
          </Link>
          <Link to="/pools" style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
            Pools
          </Link>

          {user && isLister && (
            <>
              <Link to="/listings/new" style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
                Post a Listing
              </Link>
              <Link to="/dashboard" style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
                Dashboard
              </Link>
            </>
          )}

          {user && (
            <Link to="/profile" style={{ position: 'relative', fontSize: '14px', color: 'var(--text-secondary)' }}>
              Profile
              {hasPoolUpdate && (
                <span style={{
                  position: 'absolute',
                  top: '-3px',
                  right: '-9px',
                  width: '7px',
                  height: '7px',
                  background: '#E53935',
                  borderRadius: '50%',
                  display: 'block',
                }} />
              )}
            </Link>
          )}

          {user ? (
            <button className="btn-ghost" style={{ padding: '7px 16px', fontSize: '13px' }} onClick={handleLogout}>
              Log out
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '8px' }}>
              <Link to="/login">
                <button className="btn-ghost" style={{ padding: '7px 16px', fontSize: '13px' }}>Log in</button>
              </Link>
              <Link to="/register">
                <button className="btn-primary" style={{ padding: '7px 16px', fontSize: '13px' }}>Sign up</button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  )
}
