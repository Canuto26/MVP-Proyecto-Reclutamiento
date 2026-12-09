import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { KycBadge } from '../../components/kyc/KycBadge.jsx'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { logoutAccount } from '../../lib/auth.js'
import { isOpenKyc, isResolvedKyc, kycEntryPath, KYC_NONE } from '../../lib/kycLabels.js'
import { getAspirantProfile, listAspirantInterests } from '../../lib/profile.js'

const WELCOME_KEY = 'apto-welcome-off'

function greetingName(fullName) {
  const name = String(fullName || '').trim()
  if (!name) return ''
  return name.split(/\s+/)[0]
}

function companyInitials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0]}${words[1][0]}`.toUpperCase()
}

function formatMessageWhen(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const day = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' })
    .format(date)
    .replace('.', '')
    .replace(' de ', ' ')
  const time = date.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
  return `${day}, ${time}`
}

export function HomeAspirantePage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [readyForKyc, setReadyForKyc] = useState(false)
  const [kycStatus, setKycStatus] = useState(KYC_NONE)
  const [fullName, setFullName] = useState('')
  const [completenessPct, setCompletenessPct] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [welcomeOpen, setWelcomeOpen] = useState(false)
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
          setFullName(payload.profile?.fullName || '')
          setCompletenessPct(payload.completenessPct ?? 0)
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

  useEffect(() => {
    if (!loaded) return
    const fromRegister = searchParams.get('welcome') === 'true'
    const withoutProfile = completenessPct === 0 && kycStatus === KYC_NONE
    if ((fromRegister || withoutProfile) && sessionStorage.getItem(WELCOME_KEY) !== '1') {
      setWelcomeOpen(true)
    }
  }, [loaded, completenessPct, kycStatus, searchParams])

  function dismissWelcome() {
    setWelcomeOpen(false)
    sessionStorage.setItem(WELCOME_KEY, '1')
    if (searchParams.get('welcome')) {
      const next = new URLSearchParams(searchParams)
      next.delete('welcome')
      setSearchParams(next, { replace: true })
    }
  }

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
      {welcomeOpen ? (
        <div className="welcome-banner" role="status">
          <p>¡Bienvenido a Apto.! Tu cuenta fue creada correctamente.</p>
          <button type="button" onClick={dismissWelcome} aria-label="Cerrar">
            ✕
          </button>
        </div>
      ) : null}
      <div className="home-split">
      <section className="home-card" aria-label="Tu estado y perfil">
      <h1>{greetingName(fullName) ? `Hola, ${greetingName(fullName)}` : 'Panel de aspirante'}</h1>
      <div className="progress">
        <div className="progress__meta">
          <span>Completitud</span>
          <span>{completenessPct}%</span>
        </div>
        <div className="progress__track" aria-hidden="true">
          <div className="progress__fill" style={{ width: `${completenessPct}%` }} />
        </div>
      </div>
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
      {loaded && kycStatus === KYC_NONE && readyForKyc ? (
        <div className="banner">
          <p>Tu perfil ya puede pasar a verificación.</p>
        </div>
      ) : null}
      <div className="btn-group">
        <Button variant="primary" to={completenessPct === 0 ? '/perfil' : '/perfil/editor'}>
          {completenessPct < 100 ? `Completar perfil (${completenessPct}%)` : 'Editar mi perfil'}
        </Button>
        <Button
          variant="secondary"
          to={kycStatus === KYC_NONE ? '/perfil/vista-previa' : kycEntryPath(kycStatus)}
        >
          {kycStatus === KYC_NONE ? 'Ver mi perfil' : 'Ver estado de verificación'}
        </Button>
      </div>
      </section>

      <section className="home-card" aria-label="Mensajes de empresas">
        <h2 className="inbox-heading">
          Mensajes de empresas
          {messagesLoading ? null : <span className="inbox-count">{messages.length}</span>}
        </h2>
        <p className="muted">Aquí ves la empresa y el mensaje de cada interés registrado.</p>
        {messagesLoading ? <p className="muted">Cargando mensajes…</p> : null}
        {messagesError ? <p className="field__error">{messagesError}</p> : null}
        {!messagesLoading && !messagesError && messages.length === 0 ? (
          <p className="muted">Ninguna empresa ha registrado interés.</p>
        ) : null}
        {!messagesLoading && messages.length > 0 ? (
          <div className="inbox-list">
            {messages.map((item) => (
              <article className="inbox-item" key={item.id}>
                <div className="inbox-item__top">
                  <span className="inbox-avatar" aria-hidden="true">
                    {companyInitials(item.companyName)}
                  </span>
                  <p className="inbox-item__name">{item.companyName}</p>
                  <p className="inbox-item__when">{formatMessageWhen(item.createdAt)}</p>
                </div>
                <p className="inbox-item__note">{item.note || 'Sin mensaje.'}</p>
              </article>
            ))}
          </div>
        ) : null}
      </section>
      </div>
    </Shell>
  )
}
