import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { KycBadge } from '../../components/kyc/KycBadge.jsx'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { logoutAccount } from '../../lib/auth.js'
import { formatKycWhen, isOpenKyc, isResolvedKyc, kycEntryPath, KYC_NONE } from '../../lib/kycLabels.js'
import { getAspirantProfile, listAspirantInterests } from '../../lib/profile.js'

export function HomeAspirantePage() {
  const navigate = useNavigate()
  const [readyForKyc, setReadyForKyc] = useState(false)
  const [kycStatus, setKycStatus] = useState(KYC_NONE)
  const [loaded, setLoaded] = useState(false)
  const [messages, setMessages] = useState([])
  const [messagesError, setMessagesError] = useState('')
  const [messagesLoading, setMessagesLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    getAspirantProfile()
      .then((payload) => {
        if (!cancelled) {
          setReadyForKyc(Boolean(payload.readyForKyc))
          setKycStatus(payload.kycStatus || KYC_NONE)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReadyForKyc(false)
          setKycStatus(KYC_NONE)
        }
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    listAspirantInterests()
      .then((payload) => {
        if (!cancelled) setMessages(payload.items || [])
      })
      .catch((err) => {
        if (!cancelled) setMessagesError(err.message || 'No se pudieron cargar los mensajes.')
      })
      .finally(() => {
        if (!cancelled) setMessagesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  return (
    <Shell
      wide
      nav={
        <>
          <Badge>Aspirante</Badge>
          <KycBadge status={kycStatus} />
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <div className="home-split">
      <div>
      <p className="screen-tag">A5 · Home aspirante</p>
      <h1>Cuenta creada</h1>
      <p className="muted">Siguiente paso: completa tu perfil profesional.</p>
      {loaded && isResolvedKyc(kycStatus) ? (
        <div className="banner">
          <p>
            {kycStatus === 'verificado'
              ? 'Tu perfil está verificado.'
              : 'La verificación no se aprobó. Revisa evidencias y enlaces.'}{' '}
            <Link to={kycEntryPath(kycStatus)}>Ver estado</Link>
          </p>
        </div>
      ) : null}
      {loaded && isOpenKyc(kycStatus) ? (
        <div className="banner">
          <p>
            Tu solicitud de verificación está en proceso.{' '}
            <Link to="/kyc/estado">Ver estado</Link>
          </p>
        </div>
      ) : null}
      {loaded && kycStatus === KYC_NONE && !readyForKyc ? (
        <div className="banner">
          <p>
            Tu perfil está incompleto. Complétalo para poder solicitar verificación.{' '}
            <Link to="/perfil">Completar perfil</Link>
          </p>
        </div>
      ) : null}
      {loaded && kycStatus === KYC_NONE && readyForKyc ? (
        <div className="banner">
          <p>
            Tu perfil cumple el mínimo del MVP. Puedes solicitar verificación desde el editor.{' '}
            <Link to="/perfil/editor">Ir al editor</Link>
          </p>
        </div>
      ) : null}
      <div className="btn-group">
        <Button variant="primary" to="/perfil">
          Completar perfil
        </Button>
        <Button variant="secondary" to="/perfil/editor">
          Ir al editor
        </Button>
      </div>
      </div>

      <section aria-label="Mensajes de empresas">
        <h2>Mensajes de empresas</h2>
        <p className="muted">Aquí ves la empresa y el mensaje de cada interés registrado.</p>
        {messagesLoading ? <p className="muted">Cargando mensajes…</p> : null}
        {messagesError ? <p className="field__error">{messagesError}</p> : null}
        {!messagesLoading && !messagesError && messages.length === 0 ? (
          <p className="muted">Ninguna empresa ha registrado interés.</p>
        ) : null}
        {!messagesLoading && messages.length > 0 ? (
          <div className="item-list">
            {messages.map((item) => (
              <article className="item" key={item.id}>
                <p className="item__title">{item.companyName}</p>
                <p className="item__meta">{formatKycWhen(item.createdAt)}</p>
                <p className="item__body">{item.note || 'Sin mensaje.'}</p>
              </article>
            ))}
          </div>
        ) : null}
      </section>
      </div>
    </Shell>
  )
}
