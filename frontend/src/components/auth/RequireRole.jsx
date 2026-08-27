import { Navigate } from 'react-router-dom'
import { getSession, homePathForRole } from '../../lib/auth.js'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'

export function RequireAuth({ children }) {
  const session = getSession()
  if (!session?.token || !session?.user) {
    return <Navigate to="/login" replace />
  }
  return children
}

export function RedirectIfAuthed({ children }) {
  const session = getSession()
  if (session?.token && session?.user) {
    return <Navigate to={homePathForRole(session.user.role)} replace />
  }
  return children
}

export function RequireRole({ role, children }) {
  const session = getSession()
  if (!session?.token || !session?.user) {
    return <Navigate to="/login" replace />
  }
  if (session.user.role !== role) {
    return <Navigate to={homePathForRole(session.user.role)} replace />
  }
  return children
}

export function RequireReadyForKyc({ children }) {
  const { data, loading, error } = useAspirantProfile()
  if (loading || error) {
    return (
      <main className="page page--center">
        <ProfileLoadState loading={loading} error={error} />
      </main>
    )
  }
  if (!data?.readyForKyc) {
    return <Navigate to="/perfil/editor" replace />
  }
  return children
}
