import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Shell } from '../../components/layout/Shell.jsx'

export function HomeReclutadorPage() {
  return (
    <Shell
      nav={
        <>
          <Badge>Reclutador</Badge>
          <Button variant="ghost" to="/login">
            Cerrar sesión
          </Button>
        </>
      }
    >
      <p className="screen-tag">A6 · Home reclutador</p>
      <h1>Cuenta lista</h1>
      <p className="muted">
        Explora candidatos verificados con filtros por especialidad, disponibilidad y estado KYC.
      </p>
    </Shell>
  )
}
