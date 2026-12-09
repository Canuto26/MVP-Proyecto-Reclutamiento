import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Copy, Mail } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { cancelInterest, listInterests } from '../../lib/dashboard.js'
import { logoutAccount } from '../../lib/auth.js'
import { kycBadgeLabel, kycBadgeVariant } from '../../lib/kycLabels.js'
import '../../styles/components/interests.css'

const TABS = [
  { id: 'todos', label: 'Todos' },
  { id: 'verificado', label: 'Verificados' },
  { id: 'revision', label: 'En revisión' },
  { id: 'sin', label: 'No verificados' },
]

function initials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return 'AP'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function interestBucket(status) {
  if (status === 'verificado') return 'verificado'
  if (status === 'en_revision_interna') return 'revision'
  return 'sin'
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

function interestWhen(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const time = date.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()} · ${time}`
}

export function InterestsPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cancellingId, setCancellingId] = useState('')
  const [pending, setPending] = useState(null)
  const [tab, setTab] = useState('todos')
  const [copiedId, setCopiedId] = useState('')
  const [copyFailedId, setCopyFailedId] = useState('')

  useEffect(() => {
    let cancelled = false
    listInterests()
      .then((payload) => {
        if (cancelled) return
        setItems(payload.items || [])
        setError('')
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la lista de intereses.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!copiedId) return undefined
    const timer = window.setTimeout(() => setCopiedId(''), 1600)
    return () => window.clearTimeout(timer)
  }, [copiedId])

  async function confirmCancel() {
    if (!pending) return
    const item = pending
    setCancellingId(item.candidate.id)
    setError('')
    try {
      await cancelInterest(item.candidate.id)
      setItems((current) => current.filter((entry) => entry.candidate.id !== item.candidate.id))
      setPending(null)
    } catch (err) {
      setError(err.message || 'No se pudo cancelar el interés.')
    } finally {
      setCancellingId('')
    }
  }

  async function copyEmail(item) {
    const email = item.candidate.email
    if (!email) return
    setCopyFailedId('')
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(email)
      } else {
        throw new Error('clipboard')
      }
    } catch {
      const area = document.createElement('textarea')
      area.value = email
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.left = '-9999px'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      if (!ok) {
        setCopyFailedId(item.id)
        return
      }
    }
    setCopyFailedId('')
    setCopiedId(item.id)
  }

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  const counts = {
    todos: items.length,
    verificado: items.filter((item) => interestBucket(item.candidate.kycStatus) === 'verificado').length,
    revision: items.filter((item) => interestBucket(item.candidate.kycStatus) === 'revision').length,
    sin: items.filter((item) => interestBucket(item.candidate.kycStatus) === 'sin').length,
  }
  const visible = tab === 'todos' ? items : items.filter((item) => interestBucket(item.candidate.kycStatus) === tab)

  return (
    <Shell
      wide
      nav={
        <>
          <Badge>Reclutador</Badge>
          <Button variant="ghost" to="/candidatos">
            Candidatos
          </Button>
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <div className="interests">
        <div className="interests__head">
          <div>
            <Link className="interests__back" to="/candidatos">
              ← Volver a candidatos
            </Link>
            <div className="interests__title">
              <h1>Mis intereses</h1>
              <span className="interests__count">
                {items.length} registrado{items.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>
          <Button variant="secondary" to="/candidatos">
            Explorar candidatos
          </Button>
        </div>

        <div className="interests__tabs" role="tablist" aria-label="Estado de verificación">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? 'interests__tab interests__tab--on' : 'interests__tab'}
              onClick={() => setTab(item.id)}
            >
              {item.label} ({counts[item.id]})
            </button>
          ))}
        </div>

        {loading ? <p className="muted">Cargando…</p> : null}
        {error && !pending ? <p className="field__error">{error}</p> : null}

        {!loading && !error && items.length === 0 ? (
          <div className="empty-state">
            <h2 className="empty-state__title">Sin intereses aún</h2>
            <p className="empty-state__text">
              Cuando registres interés en una ficha, el evento quedará aquí para el piloto.
            </p>
          </div>
        ) : null}

        {!loading && items.length > 0 && visible.length === 0 ? (
          <div className="empty-state">
            <h2 className="empty-state__title">Nada en este estado</h2>
            <p className="empty-state__text">No hay intereses con este estado de verificación.</p>
          </div>
        ) : null}

        {!loading && visible.length > 0 ? (
          <section className="interest-list" aria-label="Intereses">
            {visible.map((item) => {
              const copied = copiedId === item.id
              const copyFailed = copyFailedId === item.id
              return (
                <article className="interest-card" key={item.id}>
                  <div className="interest-card__top">
                    <div className="interest-card__who">
                      <div className="interest-avatar" aria-hidden="true">
                        {initials(item.candidate.fullName)}
                      </div>
                      <div>
                        <h2>{item.candidate.fullName}</h2>
                        <p className="interest-card__headline">
                          {item.candidate.headline || 'Sin resumen aún.'}
                        </p>
                      </div>
                    </div>
                    <div className="interest-card__status">
                      <Badge variant={kycBadgeVariant(item.candidate.kycStatus)}>
                        {kycBadgeLabel(item.candidate.kycStatus)}
                      </Badge>
                      {item.createdAt ? <time dateTime={item.createdAt}>{interestWhen(item.createdAt)}</time> : null}
                    </div>
                  </div>

                  <blockquote className="interest-note">
                    <span>Tu mensaje enviado:</span>
                    <p>{item.note || 'Sin mensaje'}</p>
                  </blockquote>

                  <div className="interest-card__foot">
                    {item.candidate.email ? (
                      <div className="interest-mail">
                        <Mail aria-hidden="true" />
                        <a href={`mailto:${item.candidate.email}`}>{item.candidate.email}</a>
                        <button type="button" className="interest-copy" onClick={() => copyEmail(item)}>
                          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                          {copied ? '¡Copiado!' : copyFailed ? 'No se pudo' : 'Copiar'}
                        </button>
                      </div>
                    ) : (
                      <span />
                    )}
                    <div className="interest-card__actions">
                      <button type="button" className="interest-cancel" onClick={() => setPending(item)}>
                        Cancelar interés
                      </button>
                      <Button variant="primary" to={`/candidatos/${item.candidate.id}`}>
                        Ver ficha →
                      </Button>
                    </div>
                  </div>
                </article>
              )
            })}
          </section>
        ) : null}
      </div>

      {pending
        ? createPortal(
            <div className="modal-layer interest-confirm" onClick={() => setPending(null)}>
              <div
                className="modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cancelar-interes-titulo"
                onClick={(event) => event.stopPropagation()}
              >
                <h2 id="cancelar-interes-titulo" className="modal__title">
                  Cancelar interés
                </h2>
                <p className="modal__lead">
                  Vas a retirar el interés en {pending.candidate.fullName}. Dejarás de ver su correo
                  en esta bandeja.
                </p>
                {error ? <p className="field__error">{error}</p> : null}
                <div className="modal__actions">
                  <Button variant="secondary" onClick={() => setPending(null)} disabled={Boolean(cancellingId)}>
                    Volver
                  </Button>
                  <button
                    type="button"
                    className="interest-confirm__go"
                    disabled={Boolean(cancellingId)}
                    onClick={confirmCancel}
                  >
                    {cancellingId ? 'Cancelando…' : 'Cancelar interés'}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </Shell>
  )
}
