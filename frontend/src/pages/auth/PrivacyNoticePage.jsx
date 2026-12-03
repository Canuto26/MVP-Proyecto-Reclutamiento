import { Link, useLocation } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { privacyReturnPath } from '../../lib/registerDraft.js'

export function PrivacyNoticePage() {
  const location = useLocation()
  const backTo = privacyReturnPath(location.state?.from)
  const backLabel = backTo === '/kyc' ? 'Volver a la verificación' : 'Volver al registro'
  return (
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel wide>
          <p className="screen-tag">Aviso · Piloto Ubaté</p>
          <FormBrand />
          <h1 className="form-panel__title">Aviso de privacidad</h1>
          <p className="muted">
            Texto del piloto universitario. No sustituye un dictamen jurídico.
          </p>
          <p>
            Apto. trata datos de cuenta (correo, nombre, rol) y de perfil profesional (competencias,
            evidencias, enlaces públicos, estado KYC de perfil/competencias — no biometría) para
            verificar y mostrar candidatos a reclutadores del piloto.
          </p>
          <p>
            <strong>H-03.</strong> El correo de login del aspirante no se publica en el listado de
            candidatos ni en la ficha hasta que un reclutador registre interés en ese perfil. A
            partir de ese momento, ese reclutador puede ver el correo para dar continuidad al
            contacto. Otro reclutador no lo ve mientras no registre su propio interés. No hay chat
            ni WhatsApp en el MVP.
          </p>
          <p className="hint">
            Responsable del tratamiento en el piloto: el estudiante investigador, bajo tutoría de la
            Universidad de Cundinamarca, seccional Ubaté.
          </p>
          <div className="btn-group">
            <Button variant="secondary" to={backTo}>
              {backLabel}
            </Button>
            <Link className="hint" to="/">
              Inicio
            </Link>
          </div>
        </FormPanel>
      </div>
    </main>
  )
}
