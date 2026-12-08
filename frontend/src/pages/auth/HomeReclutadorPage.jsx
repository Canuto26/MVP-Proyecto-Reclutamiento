import { useNavigate } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { logoutAccount } from '../../lib/auth.js'

export function HomeReclutadorPage() {
  const navigate = useNavigate()

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  return (
    <Shell
      nav={
        <>
          <Badge>Reclutador</Badge>
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <p className="screen-tag">A6 · Home reclutador</p>
      <h1>Cuenta lista</h1>
      <p className="muted">
        Define qué busca la empresa y luego explora candidatos.
      </p>
      <div className="btn-group" style={{ marginTop: 'var(--space-5)' }}>
        <Button variant="primary" to="/busqueda">
          Definir búsqueda
        </Button>
        <Button variant="secondary" to="/candidatos" state={{ recommend: true }}>
          Pedir candidatos
        </Button>
        <Button variant="secondary" to="/candidatos">
          Explorar candidatos
        </Button>
        <Button variant="secondary" to="/intereses">
          Mis intereses
        </Button>
        <Button variant="secondary" to="/empresa">
          Completar datos de empresa
        </Button>
      </div>
    </Shell>
  )
}
