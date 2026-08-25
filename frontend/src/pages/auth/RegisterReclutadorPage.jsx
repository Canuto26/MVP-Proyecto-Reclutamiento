import { Button } from '../../components/ui/Button.jsx'
import { AuthScreenStub } from './AuthScreenStub.jsx'

export function RegisterReclutadorPage() {
  return (
    <AuthScreenStub tag="A3b · Registro reclutador" title="Cuenta para reclutadores">
      <Button variant="secondary" block to="/registro">
        Volver a rol
      </Button>
    </AuthScreenStub>
  )
}
