import { Button } from '../../components/ui/Button.jsx'
import { AuthScreenStub } from './AuthScreenStub.jsx'

export function LoginPage() {
  return (
    <AuthScreenStub tag="A1 · Login" title="Iniciar sesión">
      <Button variant="primary" block to="/">
        Volver a la landing
      </Button>
    </AuthScreenStub>
  )
}
