import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { logoutAccount } from '../../lib/auth.js'
import { getAspirantProfile } from '../../lib/profile.js'

export function HomeAspirantePage() {
  const navigate = useNavigate()
  const [readyForKyc, setReadyForKyc] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    getAspirantProfile()
      .then((payload) => {
        if (!cancelled) setReadyForKyc(Boolean(payload.readyForKyc))
      })
      .catch(() => {
        if (!cancelled) setReadyForKyc(false)
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  return (
    <Shell
      nav={
        <>
          <Badge>Aspirante</Badge>
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <p className="screen-tag">A5 · Home aspirante</p>
      <h1>Cuenta creada</h1>
      <p className="muted">Siguiente paso: completa tu perfil profesional.</p>
      {loaded && !readyForKyc ? (
        <div className="banner">
          <p>
            Tu perfil está incompleto. Complétalo para poder solicitar verificación.{' '}
            <Link to="/perfil">Completar perfil</Link>
          </p>
        </div>
      ) : null}
      {loaded && readyForKyc ? (
        <div className="banner">
          <p>
            Tu perfil cumple el mínimo del MVP. Puedes solicitar verificación desde el editor.{' '}
            <Link to="/perfil/editor">Ir al editor</Link>
          </p>
        </div>
      ) : null}
      <div className="btn-group">
        <Button variant="primary" to="/perfil">
          Completar perfil
        </Button>
        <Button variant="secondary" to="/perfil/editor">
          Ir al editor
        </Button>
      </div>
    </Shell>
  )
}
