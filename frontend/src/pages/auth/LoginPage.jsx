import { Link } from 'react-router-dom'
import { FormPanel, FormBrand } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'

export function LoginPage() {
  return (
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel>
          <p className="screen-tag">A1 · Login</p>
          <FormBrand />
          <h1 className="form-panel__title">Iniciar sesión</h1>
          <p className="form-panel__lead muted">Ingresa con el correo de tu cuenta.</p>
          <Button variant="secondary" block to="/">
            Volver a la landing
          </Button>
          <div className="form-panel__footer">
            <p className="hint">
              ¿No tienes cuenta? <Link to="/registro">Crear cuenta</Link>
            </p>
          </div>
        </FormPanel>
      </div>
    </main>
  )
}
