import { Link } from 'react-router-dom'
import { FormPanel, FormBrand } from '../../components/layout/FormPanel.jsx'
import { RoleOption } from '../../components/auth/RoleOption.jsx'

export function RolePage() {
  return (
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel wide>
          <p className="screen-tag">A2 · Rol</p>
          <FormBrand />
          <h1 className="form-panel__title">¿Cómo vas a usar Apto?</h1>
          <p className="form-panel__lead muted">
            Elige un rol. En el MVP no se puede cambiar después.
          </p>
          <div className="role-options">
            <RoleOption
              to="/registro/aspirante"
              title="Soy estudiante o egresado"
              description="Construye un perfil verificable de competencias técnicas (Ingeniería de Sistemas — Ubaté)."
            />
            <RoleOption
              to="/registro/reclutador"
              title="Soy reclutador o empresa"
              description="Cuenta ligera para explorar candidatos verificados cuando estén disponibles."
            />
          </div>
          <div className="form-panel__footer">
            <p className="hint">
              ¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link>
            </p>
          </div>
        </FormPanel>
      </div>
    </main>
  )
}
