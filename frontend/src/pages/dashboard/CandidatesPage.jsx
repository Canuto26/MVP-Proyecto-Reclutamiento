import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Select } from '../../components/ui/Input.jsx'
import { SpecialtyOptionGroups } from '../../components/ui/SpecialtyOptionGroups.jsx'
import { RecommendationModal } from './RecommendationModal.jsx'
import { listCandidates } from '../../lib/dashboard.js'
import { logoutAccount } from '../../lib/auth.js'
import { kycBadgeLabel, kycBadgeVariant } from '../../lib/kycLabels.js'
import '../../styles/components/explorer.css'
import {
  AVAILABILITY_OPTIONS,
  WORK_MODALITY_OPTIONS,
  availabilityLabel,
} from '../../lib/profileLabels.js'

const PAGE_SIZE = 10

const EMPTY_FILTERS = {
  specialty: '',
  experience: '',
  availability: '',
  kycStatus: '',
  modality: '',
}

const EXPERIENCE_OPTIONS = [
  { value: 'sin', label: 'Sin experiencia' },
  { value: 'practica', label: 'Práctica' },
  { value: '0-1', label: '0–1' },
  { value: '1-3', label: '1–3' },
  { value: '3plus', label: '3+' },
]

const KYC_OPTIONS = [
  { value: 'verificado', label: 'Verificado' },
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'no_solicitado', label: 'No verificado' },
  { value: 'rechazado', label: 'No aprobado' },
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

function hasFilters(filters) {
  return Object.values(filters).some(Boolean)
}

function scoreTone(score) {
  if (score >= 90) return 'high'
  if (score >= 50) return 'mid'
  return 'low'
}

function validationNote(status, source) {
  if (status === 'verificado') {
    if (source === 'interna') return 'Validado vía revisión académica'
    if (source === 'github') return 'Validado vía GitHub'
    if (source === 'linkedin') return 'Validado vía LinkedIn'
    if (source === 'mixta') return 'Validado vía LinkedIn y GitHub'
    return 'Validado'
  }
  if (status === 'en_revision_interna') return 'En revisión académica'
  if (status === 'pendiente') return 'Solicitud en proceso'
  if (status === 'rechazado') return 'No aprobado'
  if (status === 'requiere_correccion') return 'Requiere corrección'
  return ''
}

function SourceMark({ source }) {
  if (source === 'github' || source === 'mixta') {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path
          fill="currentColor"
          d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"
        />
      </svg>
    )
  }
  return <ShieldCheck aria-hidden="true" />
}

export function CandidatesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [recommendOpen, setRecommendOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [draft, setDraft] = useState(EMPTY_FILTERS)
  const [applied, setApplied] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [payload, setPayload] = useState({ items: [], total: 0, page: 1, limit: PAGE_SIZE })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    listCandidates({ ...applied, page, limit: PAGE_SIZE })
      .then((data) => {
        if (cancelled) return
        setPayload(data)
        setError('')
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar el listado.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [applied, page])

  useEffect(() => {
    if (!location.state?.recommend) return
    setRecommendOpen(true)
    navigate('/candidatos', { replace: true, state: null })
  }, [location.state, navigate])

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  function updateDraft(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function handleApply(event) {
    event.preventDefault()
    setPage(1)
    setApplied({ ...draft })
    setFiltersOpen(false)
  }

  function handleClear() {
    setDraft(EMPTY_FILTERS)
    setApplied(EMPTY_FILTERS)
    setPage(1)
  }

  const totalPages = Math.max(1, Math.ceil((payload.total || 0) / (payload.limit || PAGE_SIZE)))
  const items = payload.items || []
  const limit = payload.limit || PAGE_SIZE
  const rangeFrom = payload.total ? (page - 1) * limit + 1 : 0
  const rangeTo = Math.min(page * limit, payload.total || 0)
  const filtersActive = hasFilters(draft) || hasFilters(applied)
  const appliedCount = Object.values(applied).filter(Boolean).length

  return (
    <Shell
      wide
      nav={
        <>
          <Badge>Reclutador</Badge>
          <Button variant="ghost" to="/inicio/reclutador">
            Inicio
          </Button>
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <div className="explorer">
        <div className="explorer__head">
          <div>
            <div className="explorer__title">
              <h1>Explorar candidatos</h1>
              <span className="explorer__count">
                {payload.total} disponible{payload.total === 1 ? '' : 's'}
              </span>
            </div>
            <p className="explorer__lead">Ordenados por afinidad y nivel de validación técnica.</p>
          </div>
          <div className="explorer__actions">
            <Button variant="primary" onClick={() => setRecommendOpen(true)}>
              Pedir candidatos
            </Button>
            <Button variant="secondary" to="/intereses">
              Mis intereses
            </Button>
            <Button variant="secondary" to="/empresa">
              Datos empresa
            </Button>
          </div>
        </div>

        <form
          className={`explorer-filters${filtersOpen ? ' explorer-filters--open' : ''}`}
          aria-label="Filtros"
          onSubmit={handleApply}
        >
          <h2 className="explorer-filters__title">Filtros</h2>
          <button
            type="button"
            className="explorer-filters__toggle"
            aria-expanded={filtersOpen}
            aria-controls="explorer-filter-panel"
            onClick={() => setFiltersOpen((value) => !value)}
          >
            <span>Filtros{appliedCount ? ` · ${appliedCount}` : ''}</span>
            <ChevronDown aria-hidden="true" />
          </button>
          <div id="explorer-filter-panel" className="explorer-filters__panel">
          <div className="explorer-filters__grid">
            <Field label="Especialidad" htmlFor="esp">
              <Select
                id="esp"
                value={draft.specialty}
                onChange={(event) => updateDraft('specialty', event.target.value)}
              >
                <option value="">Todas</option>
                <SpecialtyOptionGroups current={draft.specialty} />
              </Select>
            </Field>
            <Field label="Experiencia" htmlFor="exp">
              <Select
                id="exp"
                value={draft.experience}
                onChange={(event) => updateDraft('experience', event.target.value)}
              >
                <option value="">Cualquiera</option>
                {EXPERIENCE_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Disponibilidad" htmlFor="disp">
              <Select
                id="disp"
                value={draft.availability}
                onChange={(event) => updateDraft('availability', event.target.value)}
              >
                <option value="">Todas</option>
                {AVAILABILITY_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Verificación" htmlFor="kyc">
              <Select
                id="kyc"
                value={draft.kycStatus}
                onChange={(event) => updateDraft('kycStatus', event.target.value)}
              >
                <option value="">Todos</option>
                {KYC_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Modalidad" htmlFor="mod">
              <Select
                id="mod"
                value={draft.modality}
                onChange={(event) => updateDraft('modality', event.target.value)}
              >
                <option value="">Cualquiera</option>
                {WORK_MODALITY_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="explorer-filters__bar">
            {filtersActive ? (
              <button type="button" className="explorer-clear" onClick={handleClear}>
                Limpiar filtros
              </button>
            ) : null}
            <Button type="submit" variant="primary">
              Aplicar
            </Button>
          </div>
          </div>
        </form>

        {loading ? <p className="muted">Cargando…</p> : null}
        {error ? <p className="field__error">{error}</p> : null}

        {!loading && !error && items.length > 0 && !items[0].compatibility ? (
          <p className="hint">
            Define la búsqueda para ver el índice. <Link to="/busqueda">Definir búsqueda</Link>
          </p>
        ) : null}

        {!loading && !error && items.length === 0 ? (
          <div className="empty-state">
            <h2 className="empty-state__title">Sin resultados</h2>
            <p className="empty-state__text">
              No hay candidatos con estos filtros. Prueba quitar el filtro de verificación o
              especialidad.
            </p>
          </div>
        ) : null}

        {!loading && items.length > 0 ? (
          <section className="explorer-list" aria-label="Listado">
            {items.map((item) => {
              const note = validationNote(item.kycStatus, item.kycSource)
              const score = item.compatibility?.score
              return (
                <article className="explorer-card" key={item.id}>
                  <div className="explorer-card__identity">
                    <div className="explorer-avatar" aria-hidden="true">
                      {initials(item.fullName)}
                    </div>
                    <div className="explorer-card__body">
                      <div className="explorer-card__name">
                        <h2>{item.fullName}</h2>
                        <Badge variant={kycBadgeVariant(item.kycStatus)}>
                          {item.kycStatus === 'verificado'
                            ? '✓ Verificado'
                            : kycBadgeLabel(item.kycStatus)}
                        </Badge>
                      </div>
                      <p className="explorer-card__headline">
                        {item.headline || 'Sin resumen aún.'}
                      </p>
                      <p className="explorer-card__meta">
                        {[item.primarySpecialty, availabilityLabel(item.availabilityStatus)]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {item.skills?.length > 0 || note ? (
                        <div className="explorer-card__tags">
                          {item.skills?.slice(0, 5).map((skill) => (
                            <span className="explorer-skill" key={skill}>
                              {skill}
                            </span>
                          ))}
                          {note ? (
                            <span className="explorer-source">
                              <SourceMark source={item.kycSource} />
                              {note}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="explorer-card__score">
                    <div className="explorer-tip">
                      {Number.isInteger(score) ? (
                        <div
                          className={`explorer-score explorer-score--${scoreTone(score)}`}
                          tabIndex={0}
                          aria-describedby={`indice-${item.id}`}
                        >
                          <strong>Índice {score}/100</strong>
                          <div className="explorer-score__bar" aria-hidden="true">
                            <span style={{ width: `${score}%` }} />
                          </div>
                        </div>
                      ) : (
                        <span
                          className="explorer-score explorer-score--none"
                          tabIndex={0}
                          aria-describedby={`indice-${item.id}`}
                        >
                          Sin índice
                        </span>
                      )}
                      <p className="explorer-tip__bubble" role="tooltip" id={`indice-${item.id}`}>
                        {Number.isInteger(score)
                          ? 'Índice de compatibilidad. Compara la búsqueda guardada con las competencias, la experiencia, las certificaciones, la especialidad y la verificación de este perfil.'
                          : 'Índice de compatibilidad. Guarda una búsqueda para comparar ese pedido con este perfil.'}
                      </p>
                    </div>
                    <Button
                      variant={item.kycStatus === 'verificado' ? 'primary' : 'secondary'}
                      to={`/candidatos/${item.id}`}
                    >
                      Ver ficha →
                    </Button>
                  </div>
                </article>
              )
            })}
          </section>
        ) : null}

        {!loading && payload.total > limit ? (
          <div className="explorer-pager">
            <span className="explorer-pager__range">
              Mostrando {rangeFrom}–{rangeTo} de {payload.total} candidatos
            </span>
            <div className="explorer-pager__nav">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                ← Anterior
              </Button>
              <span className="explorer-pager__page">
                Página {page} de {totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Siguiente →
              </Button>
            </div>
          </div>
        ) : null}
      </div>
      <RecommendationModal open={recommendOpen} onClose={() => setRecommendOpen(false)} />
    </Shell>
  )
}
