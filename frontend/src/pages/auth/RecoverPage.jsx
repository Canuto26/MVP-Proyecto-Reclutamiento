import { Button } from '../../components/ui/Button.jsx'
import { AuthScreenStub } from './AuthScreenStub.jsx'

export function RecoverPage() {
  return (
    <AuthScreenStub tag="A4 · Recuperar" title="Recuperar acceso">
      <Button variant="secondary" block to="/login">
        Volver al login
      </Button>
    </AuthScreenStub>
  )
}
