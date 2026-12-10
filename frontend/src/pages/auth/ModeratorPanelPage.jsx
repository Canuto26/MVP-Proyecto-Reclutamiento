import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Award, Clock, FileText, Link2 } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Input, Textarea } from '../../components/ui/Input.jsx'
import { logoutAccount } from '../../lib/auth.js'
import { api } from '../../lib/api.js'
import { getToken } from '../../lib/session.js'
import { kycBadgeLabel } from '../../lib/kycLabels.js'
import { ACADEMIC_LABELS, levelLabel } from '../../lib/profileLabels.js'
import { REVIEW_SECTIONS, composeReviewNote, reviewStatus } from '../../lib/reviewNote.js'
import '../../styles/components/moderator-queue.css'
import '../../styles/components/moderator-audit.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const EMPTY_VERDICTS = {
  enlaces: '',
  competencias: '',
  experiencias: '',
  certificaciones: '',
  hoja: '',
}
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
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

function monthLabel(value) {
  if (!value) return ''
  const [year, month] = String(value).slice(0, 10).split('-')
  const name = MONTH_NAMES[Number(month) - 1]
  return name && year ? `${name} ${year}` : String(value).slice(0, 10)
}

function auditRange(startDate, endDate) {
  const start = monthLabel(startDate)
  if (!start) return ''
  return `${start} — ${endDate ? monthLabel(endDate) : 'Actual'}`
}

function programLine(profile) {
  const academic = ACADEMIC_LABELS[profile?.academicStatus]
  const program = profile?.program || 'Ingeniería de Sistemas'
  const base = /ubat[eé]/i.test(program) ? program : `${program} — Ubaté`
  return academic ? `${base} · ${academic}` : base
}

function firstName(fullName) {
  return String(fullName || 'el aspirante').trim().split(/\s+/)[0]
}

function VerdictControl({ value, onChange, label }) {
  return (
    <div className="audit-switch" role="group" aria-label={`Dictamen de ${label}`}>
      <button
        type="button"
        className={value === 'aprobado' ? 'audit-switch__btn audit-switch__btn--ok' : 'audit-switch__btn'}
        aria-pressed={value === 'aprobado'}
        onClick={() => onChange('aprobado')}
      >
        ✓ Aprobado
      </button>
      <button
        type="button"
        className={value === 'no_aprobado' ? 'audit-switch__btn audit-switch__btn--no' : 'audit-switch__btn'}
        aria-pressed={value === 'no_aprobado'}
        onClick={() => onChange('no_aprobado')}
      >
        ✕ No aprobado
      </button>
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
  const [pdfError, setPdfError] = useState('')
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
      setPdfError('')
      return undefined
    }
    let active = true
    let objectUrl = ''
    setPdfUrl('')
    setPdfError('')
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
        if (active) setPdfError('No se pudo abrir el PDF. Hay que volver a adjuntarlo.')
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
    const active = Object.fromEntries(applicable.map((key) => [key, verdicts[key] || '']))
    const status = reviewStatus(active)
    if (!status) {
      setError(
        applicable.length === 0
          ? 'Este perfil no tiene evidencias para dictaminar.'
          : 'Marca cada apartado con evidencia como aprobado o no aprobado.',
      )
      return
    }
    if (status !== 'verificado' && !note.trim()) {
      setError('Escribe el motivo de no aprobación.')
      return
    }
    const composed = composeReviewNote(note, active)
    const currentId = review.id
    setBusy(true)
    setError('')
    try {
      await api(`/api/v1/moderador/revisiones/${currentId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ status, note: composed }),
      })
      const payload = await api('/api/v1/moderador/revisiones')
      const nextItems = payload.items || []
      setItems(nextItems)
      const next = nextItems
        .filter((item) => (item.status === 'en_revision_interna' || !item.status) && item.id !== currentId)
        .sort((left, right) => new Date(left.requestedAt) - new Date(right.requestedAt))[0]
      if (next) {
        await openCase(next.id)
      } else {
        setReview(null)
        setNote('')
        setVerdicts(EMPTY_VERDICTS)
      }
    } catch (err) {
      setError(err.message || 'No se pudo guardar la decisión.')
    } finally {
      setBusy(false)
    }
  }

  const profile = review?.profile
  const linkRows = [
    { key: 'linkedin', label: 'LinkedIn', url: profile?.linkedinUrl },
    { key: 'github', label: 'GitHub', url: profile?.githubUrl },
    { key: 'portfolio', label: 'Portafolio', url: profile?.portfolioUrl },
  ]
  const applicable = [
    linkRows.some((item) => item.url) ? 'enlaces' : '',
    review?.competencies?.length ? 'competencias' : '',
    review?.experiences?.length ? 'experiencias' : '',
    review?.certifications?.length ? 'certificaciones' : '',
    profile?.cv ? 'hoja' : '',
  ].filter(Boolean)
  const activeVerdicts = Object.fromEntries(applicable.map((key) => [key, verdicts[key] || '']))
  const sectionLines = composeReviewNote('', activeVerdicts)
  const needsReason = applicable.some((key) => verdicts[key] === 'no_aprobado')
  const evaluated = applicable.filter((key) => verdicts[key] === 'aprobado' || verdicts[key] === 'no_aprobado')
  function setVerdict(key, value) {
    setError('')
    setVerdicts((current) => ({ ...current, [key]: value }))
  }

  function setAll(value) {
    setError('')
    setVerdicts({
      ...EMPTY_VERDICTS,
      ...Object.fromEntries(applicable.map((key) => [key, value])),
    })
  }

  const allApproved = applicable.length > 0 && applicable.every((key) => verdicts[key] === 'aprobado')
  const allRejected = applicable.length > 0 && applicable.every((key) => verdicts[key] === 'no_aprobado')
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
      {!review ? (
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
      ) : null}

      {review && profile ? (
        <div className="audit">
          <button type="button" className="audit-back" onClick={() => setReview(null)}>
            ← Volver a la cola ({counts.revision} {counts.revision === 1 ? 'pendiente' : 'pendientes'})
          </button>

          <header className="audit-hero">
            <div className="audit-hero__who">
              <div className="audit-avatar" aria-hidden="true">
                {initials(profile.fullName)}
              </div>
              <div>
                <h1>{profile.fullName}</h1>
                <p>{profile.headline || 'Sin resumen'}</p>
                <p>{programLine(profile)}</p>
              </div>
            </div>
            <div className="audit-hero__actions">
              <button
                type="button"
                className="audit-quick audit-quick--ok"
                aria-pressed={allApproved}
                disabled={busy || applicable.length === 0}
                onClick={() => setAll('aprobado')}
              >
                ✓ Aprobar todo
              </button>
              <button
                type="button"
                className="audit-quick audit-quick--no"
                aria-pressed={allRejected}
                disabled={busy || applicable.length === 0}
                onClick={() => setAll('no_aprobado')}
              >
                ✕ Rechazar todo
              </button>
            </div>
          </header>

          <div className="audit-layout">
            <div className="audit-main">
              <article className="audit-card">
                <header className="audit-card__head">
                  <h2>Enlaces profesionales</h2>
                  {applicable.includes('enlaces') ? (
                    <VerdictControl
                      label="enlaces"
                      value={verdicts.enlaces}
                      onChange={(value) => setVerdict('enlaces', value)}
                    />
                  ) : (
                    <span className="audit-na">No adjuntado · No aplica</span>
                  )}
                </header>
                <ul className="audit-links">
                  {linkRows.map((item) => (
                    <li key={item.key}>
                      <span>
                        <Link2 aria-hidden="true" />
                        {item.label}
                      </span>
                      {item.url ? (
                        <a href={item.url} target="_blank" rel="noreferrer">
                          Abrir enlace ↗
                        </a>
                      ) : (
                        <span className="audit-missing">No informado</span>
                      )}
                    </li>
                  ))}
                </ul>
              </article>

              <article className="audit-card">
                <header className="audit-card__head">
                  <h2>Competencias y tecnologías</h2>
                  {applicable.includes('competencias') ? (
                    <VerdictControl
                      label="competencias"
                      value={verdicts.competencias}
                      onChange={(value) => setVerdict('competencias', value)}
                    />
                  ) : (
                    <span className="audit-na">No aplica</span>
                  )}
                </header>
                {(review.competencies || []).length === 0 ? (
                  <p className="audit-missing">Sin competencias declaradas.</p>
                ) : (
                  <ul className="audit-tags">
                    {(review.competencies || []).map((item) => (
                      <li key={item.id}>
                        {item.name}
                        {item.level ? <span>{levelLabel(item.level)}</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </article>

              <article className="audit-card">
                <header className="audit-card__head">
                  <h2>Experiencias</h2>
                  {applicable.includes('experiencias') ? (
                    <VerdictControl
                      label="experiencias"
                      value={verdicts.experiencias}
                      onChange={(value) => setVerdict('experiencias', value)}
                    />
                  ) : (
                    <span className="audit-na">No aplica</span>
                  )}
                </header>
                {review.experiences.length === 0 ? (
                  <p className="audit-missing">Sin experiencias.</p>
                ) : (
                  <div className="audit-items">
                    {review.experiences.map((item) => (
                      <article key={item.id}>
                        <p>
                          <strong>{item.title}</strong>
                          {item.organization ? ` · ${item.organization}` : ''}
                        </p>
                        <p>{auditRange(item.startDate, item.endDate)}</p>
                        <p>{item.description || 'Sin descripción.'}</p>
                      </article>
                    ))}
                  </div>
                )}
              </article>

              <article className="audit-card">
                <header className="audit-card__head">
                  <h2>Certificaciones</h2>
                  {applicable.includes('certificaciones') ? (
                    <VerdictControl
                      label="certificaciones"
                      value={verdicts.certificaciones}
                      onChange={(value) => setVerdict('certificaciones', value)}
                    />
                  ) : (
                    <span className="audit-na">No aplica</span>
                  )}
                </header>
                {review.certifications.length === 0 ? (
                  <p className="audit-missing">Sin certificaciones.</p>
                ) : (
                  <div className="audit-items">
                    {review.certifications.map((item) => (
                      <article key={item.id}>
                        <p>
                          <Award aria-hidden="true" />
                          <strong>{item.name}</strong>
                          {item.issuer ? ` · ${item.issuer}` : ''}
                          {item.yearEarned ? ` · ${item.yearEarned}` : ''}
                        </p>
                        {item.evidenceUrl ? (
                          <a href={item.evidenceUrl} target="_blank" rel="noreferrer">
                            Abrir enlace ↗
                          </a>
                        ) : (
                          <span className="audit-warn">⚠ Sin soporte adjunto</span>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </article>

              <article className={profile.cv ? 'audit-card' : 'audit-card audit-card--empty'}>
                <header className="audit-card__head">
                  <h2>Hoja de vida (PDF)</h2>
                  {applicable.includes('hoja') ? (
                    <VerdictControl
                      label="hoja de vida"
                      value={verdicts.hoja}
                      onChange={(value) => setVerdict('hoja', value)}
                    />
                  ) : (
                    <span className="audit-na">Sin archivo</span>
                  )}
                </header>
                {!profile.cv ? (
                  <div className="audit-file-empty">
                    <FileText aria-hidden="true" />
                    <p>No hay PDF.</p>
                  </div>
                ) : (
                  <>
                    <div className="audit-file-actions">
                      {pdfUrl ? (
                        <>
                          <a href={pdfUrl} target="_blank" rel="noreferrer">
                            Ver PDF
                          </a>
                          <a href={pdfUrl} download={profile.cv.fileName}>
                            Descargar PDF
                          </a>
                        </>
                      ) : (
                        <span className="audit-missing">
                          {pdfError || 'Abriendo el archivo…'}
                        </span>
                      )}
                    </div>
                    {pdfUrl ? (
                      <iframe className="audit-pdf" title="Hoja de vida" src={pdfUrl} />
                    ) : null}
                  </>
                )}
              </article>
            </div>

            <aside className="audit-side">
              <section className="audit-panel" aria-label="Dictamen final">
                {error ? <p className="form-error">{error}</p> : null}
                <h2>Resumen de revisión</h2>
                <p className="audit-progress">
                  {applicable.length === 0
                    ? 'No hay apartados con evidencia.'
                    : `${evaluated.length} de ${applicable.length} apartados evaluados`}
                </p>
                <ul className="audit-chips">
                  {applicable.map((key) => {
                    const section = REVIEW_SECTIONS.find((item) => item.key === key)
                    const value = verdicts[key]
                    const state = value === 'aprobado' ? 'ok' : value === 'no_aprobado' ? 'no' : 'wait'
                    const mark = value === 'aprobado' ? '✓' : value === 'no_aprobado' ? '✕' : '·'
                    return (
                      <li key={key} className={`audit-chip audit-chip--${state}`}>
                        {section?.label} {mark}
                      </li>
                    )
                  })}
                </ul>

                <label className={needsReason ? 'audit-note audit-note--required' : 'audit-note'} htmlFor="audit-note">
                  {needsReason ? 'Motivo de no aprobación (Obligatorio)' : 'Comentario opcional para el aspirante'}
                  <Textarea
                    id="audit-note"
                    value={note}
                    maxLength={500}
                    aria-required={needsReason}
                    placeholder={
                      needsReason
                        ? 'Explica qué debe corregir el aspirante.'
                        : 'Visible solo si quieres dejar una nota.'
                    }
                    onChange={(event) => setNote(event.target.value)}
                  />
                </label>

                <div className="audit-preview">
                  <p>Así lo verá {firstName(profile.fullName)}</p>
                  <strong>
                    {needsReason
                      ? 'Requiere corrección'
                      : allApproved
                        ? 'Perfil verificado'
                        : 'Dictamen en curso'}
                  </strong>
                  <p>{note.trim() || 'Sin comentario.'}</p>
                  <p>{sectionLines || 'El resultado de cada apartado aparecerá aquí.'}</p>
                </div>

                <Button variant="primary" block disabled={busy} onClick={decide}>
                  Enviar decisión y continuar →
                </Button>
              </section>
            </aside>
          </div>
        </div>
      ) : null}
    </Shell>
  )
}
