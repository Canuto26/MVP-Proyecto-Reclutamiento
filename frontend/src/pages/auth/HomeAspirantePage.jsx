import { Link, useNavigate } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { logoutAccount } from '../../lib/auth.js'

export function HomeAspirantePage() {
  const navigate = useNavigate()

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
      <div className="banner">
        <p>
          Tu perfil está incompleto. Complétalo para poder solicitar verificación.{' '}
          <Link to="/perfil">Completar perfil</Link>
        </p>
      </div>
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
