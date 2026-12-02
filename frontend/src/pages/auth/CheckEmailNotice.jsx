import { Link } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'

export function CheckEmailNotice({ confirmationToken }) {
  const link = confirmationToken
    ? `/confirmar-correo?token=${encodeURIComponent(confirmationToken)}`
    : null

  return (
    <FormPanel wide>
      <FormBrand />
      <h1 className="form-panel__title">Revisa tu correo</h1>
      <p className="form-panel__lead">
        La sesión empieza cuando abras el enlace de un solo uso.
      </p>
      {link ? (
        <p className="hint">
          En este equipo el enlace se muestra aquí porque el envío de correo todavía no está
          conectado.{' '}
          <Link to={link}>Abrir enlace de confirmación</Link>
        </p>
      ) : null}
      <div className="form-panel__footer">
        <p className="hint">
          <Link to="/login">Ir al inicio de sesión</Link>
        </p>
      </div>
    </FormPanel>
  )
}
