import { Button } from '../../components/ui/Button.jsx'
import { AuthScreenStub } from './AuthScreenStub.jsx'

export function RegisterAspirantePage() {
  return (
    <AuthScreenStub tag="A3a · Registro aspirante" title="Crea tu cuenta">
      <Button variant="secondary" block to="/registro">
        Volver a rol
      </Button>
    </AuthScreenStub>
  )
}
