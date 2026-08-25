import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Shell } from '../../components/layout/Shell.jsx'

export function HomeAspirantePage() {
  return (
    <Shell
      nav={
        <>
          <Badge>Aspirante</Badge>
          <Button variant="ghost" to="/login">
            Cerrar sesión
          </Button>
        </>
      }
    >
      <p className="screen-tag">A5 · Home aspirante</p>
      <h1>Cuenta creada</h1>
      <p className="muted">Siguiente paso: completa tu perfil profesional.</p>
    </Shell>
  )
}
