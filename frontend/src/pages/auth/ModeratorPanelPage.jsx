import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Input, Textarea } from '../../components/ui/Input.jsx'
import { logoutAccount } from '../../lib/auth.js'
import { api } from '../../lib/api.js'
import { getToken } from '../../lib/session.js'
import { kycBadgeLabel } from '../../lib/kycLabels.js'
import { ACADEMIC_LABELS } from '../../lib/profileLabels.js'
import { composeReviewNote, reviewStatus } from '../../lib/reviewNote.js'
import '../../styles/components/moderator-queue.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

function dateLabel(value) {
  if (!value) return 'Actual'
  const text = String(value).slice(0, 10)
  return text || 'Actual'
}

const EMPTY_VERDICTS = { enlaces: '', experiencias: '', certificaciones: '', hoja: '' }
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const TABS = [
  { id: 'revision', label: 'En revisión' },
  { id: 'correction', label: 'Requieren corrección' },
  { id: 'verified', label: 'Verificados' },
  { id: 'all', label: 'Todos' },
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

function countWord(count, one, many) {
  return `${count} ${count === 1 ? one : many}`
}

function requestedLabel(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `Solicitado el ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

function inTab(item, tab) {
  if (tab === 'revision') return item.status === 'en_revision_interna' || !item.status
  if (tab === 'correction') return item.status === 'requiere_correccion'
  if (tab === 'verified') return item.status === 'verificado'
  return true
}

function SectionVerdict({ value, onChange }) {
  return (
    <div className="btn-group" style={{ margin: 'var(--space-3) 0 var(--space-5)' }}>
      <Button
        variant={value === 'aprobado' ? 'primary' : 'secondary'}
        aria-pressed={value === 'aprobado'}
        onClick={() => onChange('aprobado')}
      >
        Aprobado
      </Button>
      <Button
        variant={value === 'no_aprobado' ? 'primary' : 'secondary'}
        aria-pressed={value === 'no_aprobado'}
        onClick={() => onChange('no_aprobado')}
      >
        No aprobado
      </Button>
    </div>
  )
}

export function ModeratorPanelPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [review, setReview] = useState(null)
  const [note, setNote] = useState('')
  const [verdicts, setVerdicts] = useState(EMPTY_VERDICTS)
  const [busy, setBusy] = useState(false)
  const [pdfUrl, setPdfUrl] = useState('')
  const [tab, setTab] = useState('revision')
  const [query, setQuery] = useState('')

  async function loadQueue() {
    const payload = await api('/api/v1/moderador/revisiones')
    setItems(payload.items || [])
  }

  useEffect(() => {
    let cancelled = false
    loadQueue()
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la cola.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!review?.profile?.cv) {
      setPdfUrl('')
      return undefined
    }
    let active = true
    let objectUrl = ''
    const token = getToken()
    fetch(`${API_URL}/api/v1/moderador/revisiones/${review.id}/hoja-de-vida`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((response) => {
        if (!response.ok) throw new Error('No se pudo abrir el PDF.')
        return response.blob()
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        if (active) setPdfUrl(objectUrl)
      })
      .catch(() => {
        if (active) setPdfUrl('')
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [review?.id, review?.profile?.cv])

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  async function openCase(id) {
    setError('')
    setNote('')
    setVerdicts(EMPTY_VERDICTS)
    const payload = await api(`/api/v1/moderador/revisiones/${id}`)
    setReview(payload.review)
  }

  async function decide() {
    if (!review) return
    const status = reviewStatus(verdicts)
    if (!status) {
      setError('Marca cada apartado como aprobado o no aprobado.')
      return
    }
    if (status !== 'verificado' && !note.trim()) {
      setError('Escribe el comentario para el aspirante.')
      return
    }
    const composed = composeReviewNote(note, verdicts)
    setBusy(true)
    setError('')
    try {
      await api(`/api/v1/moderador/revisiones/${review.id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ status, note: composed }),
      })
      setReview(null)
      setNote('')
      setVerdicts(EMPTY_VERDICTS)
      await loadQueue()
    } catch (err) {
      setError(err.message || 'No se pudo guardar la decisión.')
    } finally {
      setBusy(false)
    }
  }

  const profile = review?.profile
  const preview = composeReviewNote(note, verdicts)
  function setVerdict(key, value) {
    setVerdicts((current) => ({ ...current, [key]: value }))
  }

  function setAll(value) {
    setVerdicts({
      enlaces: value,
      experiencias: value,
      certificaciones: value,
      hoja: value,
    })
  }

  const allApproved = Object.values(verdicts).every((value) => value === 'aprobado')
  const allRejected = Object.values(verdicts).every((value) => value === 'no_aprobado')
  const counts = {
    revision: items.filter((item) => inTab(item, 'revision')).length,
    correction: items.filter((item) => item.status === 'requiere_correccion').length,
    verified: items.filter((item) => item.status === 'verificado').length,
    returned:
      items.filter((item) => item.status === 'requiere_correccion' || item.status === 'rechazado').length,
  }
  const needle = query.trim().toLowerCase()
  const visible = items
    .filter((item) => inTab(item, tab))
    .filter((item) => !needle || String(item.fullName || '').toLowerCase().includes(needle))
    .sort((left, right) => {
      const delta = new Date(left.requestedAt) - new Date(right.requestedAt)
      return tab === 'revision' ? delta : -delta
    })

  return (
    <Shell
      wide
      nav={
        <>
          <Badge>Moderador</Badge>
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <div className="moderator">
        <div>
          <h1>Revisión y validación de perfiles</h1>
          <p className="moderator__lead">
            Verifica la autenticidad de las competencias, experiencias y evidencias declaradas por
            los aspirantes.
          </p>
        </div>

        <div className="moderator-kpis">
          <article className="moderator-kpi moderator-kpi--wait">
            <span>Pendientes en cola</span>
            <strong>{loading ? '…' : counts.revision}</strong>
            <p>{counts.revision === 1 ? 'perfil' : 'perfiles'}</p>
          </article>
          <article className="moderator-kpi moderator-kpi--ok">
            <span>Verificados</span>
            <strong>{loading ? '…' : counts.verified}</strong>
            <p>Total aprobados</p>
          </article>
          <article className="moderator-kpi moderator-kpi--back">
            <span>Con correcciones / rechazados</span>
            <strong>{loading ? '…' : counts.returned}</strong>
            <p>Total devueltos</p>
          </article>
        </div>

        {error && !review ? <p className="form-error">{error}</p> : null}
        {loading ? <p className="muted">Cargando la cola…</p> : null}

        {!loading && !review ? (
          <section className="moderator-board" aria-label="Cola de revisión">
            <div className="moderator-board__bar">
              <div className="moderator-tabs" role="tablist" aria-label="Estado de la revisión">
                {TABS.map((item) => {
                  const total =
                    item.id === 'revision'
                      ? counts.revision
                      : item.id === 'correction'
                        ? counts.correction
                        : item.id === 'verified'
                          ? counts.verified
                          : items.length
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === item.id}
                      className={tab === item.id ? 'moderator-tab moderator-tab--on' : 'moderator-tab'}
                      onClick={() => setTab(item.id)}
                    >
                      {item.label} ({total})
                    </button>
                  )
                })}
              </div>
              <Input
                className="moderator-search"
                value={query}
                placeholder="Buscar por nombre..."
                aria-label="Buscar por nombre"
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>

            {visible.length === 0 ? (
              <p className="moderator-empty">No hay perfiles en esta vista.</p>
            ) : (
              <ul className="moderator-rows">
                {visible.map((item) => {
                  const evidences = (item.experienceCount || 0) + (item.certificationCount || 0)
                  const open = item.status === 'en_revision_interna' || !item.status
                  return (
                    <li className="moderator-row" key={item.id}>
                      <div className="moderator-row__who">
                        <div className="moderator-avatar" aria-hidden="true">
                          {initials(item.fullName)}
                        </div>
                        <div>
                          <div className="moderator-row__name">
                            <strong>{item.fullName}</strong>
                            {ACADEMIC_LABELS[item.academicStatus] ? (
                              <span className="moderator-pill">{ACADEMIC_LABELS[item.academicStatus]}</span>
                            ) : null}
                            {item.resubmitted ? <span className="moderator-pill">Reenviada</span> : null}
                          </div>
                          <p>{item.headline || 'Sin resumen'}</p>
                        </div>
                      </div>
                      <div className="moderator-row__meta">
                        <p>
                          {countWord(item.competencyCount || 0, 'competencia', 'competencias')}
                          {' · '}
                          {countWord(evidences, 'evidencia', 'evidencias')}
                        </p>
                        <time dateTime={item.requestedAt}>
                          <Clock aria-hidden="true" />
                          {requestedLabel(item.requestedAt)}
                        </time>
                      </div>
                      {open ? (
                        <Button variant="primary" onClick={() => openCase(item.id)}>
                          Revisar →
                        </Button>
                      ) : (
                        <span className="moderator-state">{kycBadgeLabel(item.status)}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ) : null}
      </div>

      {review && profile ? (
        <section style={{ marginTop: 'var(--space-5)' }}>
          {error ? <p className="form-error">{error}</p> : null}
          <div className="btn-group">
            <Button variant="ghost" onClick={() => setReview(null)}>
              Volver a la cola
            </Button>
          </div>
          <h2>{profile.fullName}</h2>
          <p>{profile.headline || 'Sin resumen'}</p>

          <h3>Enlaces</h3>
          <ul className="checklist">
            <li>
              <span>LinkedIn</span>
              {profile.linkedinUrl ? (
                <a href={profile.linkedinUrl} target="_blank" rel="noreferrer">
                  {profile.linkedinUrl}
                </a>
              ) : (
                <span className="muted">No informado</span>
              )}
            </li>
            <li>
              <span>GitHub</span>
              {profile.githubUrl ? (
                <a href={profile.githubUrl} target="_blank" rel="noreferrer">
                  {profile.githubUrl}
                </a>
              ) : (
                <span className="muted">No informado</span>
              )}
            </li>
            <li>
              <span>Portafolio</span>
              {profile.portfolioUrl ? (
                <a href={profile.portfolioUrl} target="_blank" rel="noreferrer">
                  {profile.portfolioUrl}
                </a>
              ) : (
                <span className="muted">No informado</span>
              )}
            </li>
          </ul>
          <SectionVerdict value={verdicts.enlaces} onChange={(value) => setVerdict('enlaces', value)} />

          <h3>Experiencias</h3>
          {review.experiences.length === 0 ? (
            <p className="muted">Sin experiencias.</p>
          ) : (
            review.experiences.map((item) => (
              <article key={item.id} className="status-panel" style={{ marginBottom: 'var(--space-3)' }}>
                <p>
                  <strong>{item.title}</strong> · {item.organization}
                </p>
                <p className="muted">
                  {dateLabel(item.startDate)} — {dateLabel(item.endDate)}
                </p>
                <p>{item.description || 'Sin descripción.'}</p>
              </article>
            ))
          )}
          <SectionVerdict
            value={verdicts.experiencias}
            onChange={(value) => setVerdict('experiencias', value)}
          />

          <h3>Certificaciones</h3>
          {review.certifications.length === 0 ? (
            <p className="muted">Sin certificaciones.</p>
          ) : (
            review.certifications.map((item) => (
              <article key={item.id} className="status-panel" style={{ marginBottom: 'var(--space-3)' }}>
                <p>
                  <strong>{item.name}</strong> · {item.issuer} · {item.yearEarned}
                </p>
                {item.evidenceUrl ? (
                  <a href={item.evidenceUrl} target="_blank" rel="noreferrer">
                    {item.evidenceUrl}
                  </a>
                ) : (
                  <p className="muted">Sin enlace de evidencia.</p>
                )}
              </article>
            ))
          )}
          <SectionVerdict
            value={verdicts.certificaciones}
            onChange={(value) => setVerdict('certificaciones', value)}
          />

          <h3>Hoja de vida</h3>
          {!profile.cv ? <p className="muted">No hay PDF.</p> : null}
          {pdfUrl ? (
            <iframe
              title="Hoja de vida"
              src={pdfUrl}
              style={{ width: '100%', height: '640px', border: '1px solid var(--color-border, #ccc)' }}
            />
          ) : null}
          <SectionVerdict value={verdicts.hoja} onChange={(value) => setVerdict('hoja', value)} />

          <h3>Decisión</h3>
          <Textarea
            value={note}
            maxLength={500}
            placeholder="Comentario para el aspirante. Obligatorio si algún apartado queda no aprobado."
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="btn-group" style={{ marginTop: 'var(--space-4)' }}>
            <Button
              variant={allApproved ? 'primary' : 'secondary'}
              aria-pressed={allApproved}
              disabled={busy}
              onClick={() => setAll('aprobado')}
            >
              Aprobar todo
            </Button>
            <Button
              variant={allRejected ? 'primary' : 'secondary'}
              aria-pressed={allRejected}
              disabled={busy}
              onClick={() => setAll('no_aprobado')}
            >
              No aprobar todo
            </Button>
          </div>
          <div className="status-panel" style={{ marginTop: 'var(--space-3)' }}>
            <p className="hint">Así lo verá el aspirante</p>
            <p style={{ whiteSpace: 'pre-line', marginTop: 'var(--space-2)' }}>
              {preview || 'El comentario y el resultado de cada apartado aparecerán aquí.'}
            </p>
          </div>
          <div className="btn-group" style={{ marginTop: 'var(--space-4)' }}>
            <Button variant="primary" disabled={busy} onClick={decide}>
              Enviar decisión
            </Button>
          </div>
        </section>
      ) : null}
    </Shell>
  )
}
