import { Link, useLocation } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { privacyReturnPath } from '../../lib/registerDraft.js'
import '../../styles/components/notice.css'

export function PrivacyNoticePage() {
  const location = useLocation()
  const backTo = privacyReturnPath(location.state?.from)
  const backLabel = backTo === '/kyc' ? 'Volver a la verificación' : 'Volver al registro'
  return (
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel wide>
          <article className="notice">
            <p className="notice__tag">Protección de datos · Ley 1581 de 2012</p>
            <FormBrand />
            <h1 className="form-panel__title">Aviso de Privacidad y Tratamiento de Datos Personales</h1>
            <p className="notice__lead">
              Proyecto académico — Programa de Ingeniería de Sistemas, Universidad de Cundinamarca
              (Seccional Ubaté).
            </p>

            <h2>1. Finalidad del tratamiento de datos</h2>
            <p>
              En cumplimiento de la Ley 1581 de 2012 y el Decreto 1377 de 2013, Apto. recolecta y
              trata los datos personales suministrados voluntariamente por estudiantes, egresados y
              reclutadores (datos de identificación, contacto, formación académica, competencias
              técnicas, experiencias y soportes documentales) con la única finalidad de:
            </p>
            <ul>
              <li>Verificar la autenticidad de las competencias y evidencias académicas o laborales declaradas.</li>
              <li>
                Facilitar la visibilidad profesional de los aspirantes y conectarlos con
                oportunidades laborales o de práctica ofrecidas por organizaciones registradas.
              </li>
              <li>
                Generar métricas agregadas y anónimas sobre empleabilidad e impacto académico dentro
                del proyecto universitario.
              </li>
            </ul>
            <p>La plataforma no recolecta ni trata datos sensibles ni biométricos.</p>

            <h2>2. Confidencialidad y acceso a datos de contacto</h2>
            <p>
              La información de contacto directo del aspirante (correo electrónico y hoja de vida)
              permanece protegida y no es visible en el explorador público ni en las fichas
              generales de candidatos. Estos datos solo se comparten con un reclutador específico
              cuando este registra formalmente su interés en el perfil; para los demás usuarios
              continúan restringidos.
            </p>

            <h2>3. Derechos del titular (Habeas Data)</h2>
            <p>
              Como titular de los datos personales, tienes derecho en cualquier momento a conocer,
              actualizar, rectificar y solicitar la supresión de tu información, así como a revocar
              la autorización otorgada para su tratamiento, a través de las opciones de edición de
              tu cuenta o contactando al responsable del proyecto.
            </p>

            <h2>4. Responsable del tratamiento</h2>
            <p>
              El tratamiento de los datos dentro de este entorno académico es administrado por el
              equipo investigador del proyecto Apto., bajo la supervisión académica del programa de
              Ingeniería de Sistemas de la Universidad de Cundinamarca — Seccional Ubaté.
            </p>

            <div className="notice__actions">
              <Button variant="secondary" to={backTo}>
                {backLabel}
              </Button>
              <Link to="/">Inicio</Link>
            </div>
          </article>
        </FormPanel>
      </div>
    </main>
  )
}
