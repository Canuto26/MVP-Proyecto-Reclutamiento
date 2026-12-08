import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { KycBadge } from '../../components/kyc/KycBadge.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Select } from '../../components/ui/Input.jsx'
import { SpecialtyOptionGroups } from '../../components/ui/SpecialtyOptionGroups.jsx'
import { RecommendationModal } from './RecommendationModal.jsx'
import { listCandidates } from '../../lib/dashboard.js'
import { logoutAccount } from '../../lib/auth.js'
import { recruiterKycHint } from '../../lib/kycLabels.js'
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

export function CandidatesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [recommendOpen, setRecommendOpen] = useState(false)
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
  }

  const totalPages = Math.max(1, Math.ceil((payload.total || 0) / (payload.limit || PAGE_SIZE)))
  const items = payload.items || []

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
      <div className="dashboard-layout">
        <div className="dashboard-layout__head">
          <div>
            <p className="screen-tag">D1 · Dashboard</p>
            <h1 style={{ marginBottom: '0.25rem' }}>Candidatos</h1>
            <p className="dashboard-layout__count">
              {payload.total} resultado{payload.total === 1 ? '' : 's'} · índice de mayor a menor
            </p>
          </div>
          <div className="btn-group">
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

        <form className="filters" aria-label="Filtros" onSubmit={handleApply}>
          <h2 className="filters__title">Filtros</h2>
          <div className="filters__row">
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
            <Field label="Estado KYC" htmlFor="kyc">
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
            <div className="field" style={{ justifyContent: 'end' }}>
              <label className="field__label" htmlFor="aplicar" style={{ visibility: 'hidden' }}>
                Aplicar
              </label>
              <Button type="submit" variant="primary" block id="aplicar">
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
          <section className="candidate-list" aria-label="Listado">
            {items.map((item) => (
              <article className="candidate" key={item.id}>
                <div className="candidate__top">
                  <div>
                    <h2 className="candidate__name">{item.fullName}</h2>
                    <p className="candidate__headline">{item.headline || 'Sin resumen aún.'}</p>
                    <p className="candidate__meta">
                      {[item.primarySpecialty, availabilityLabel(item.availabilityStatus)]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <KycBadge status={item.kycStatus} />
                  <span className="hint">
                    {item.compatibility ? `Índice ${item.compatibility.score}/100` : 'Sin índice'}
                  </span>
                </div>
                {item.skills?.length > 0 ? (
                  <div className="chip-row">
                    {item.skills.slice(0, 5).map((skill) => (
                      <span className="chip" key={skill}>
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="candidate__actions">
                  <span className="hint">{recruiterKycHint(item.kycStatus, item.kycSource)}</span>
                  <Button
                    variant={item.kycStatus === 'verificado' ? 'primary' : 'secondary'}
                    to={`/candidatos/${item.id}`}
                  >
                    Ver ficha
                  </Button>
                </div>
              </article>
            ))}
          </section>
        ) : null}

        {payload.total > payload.limit ? (
          <div className="btn-group">
            <Button
              variant="ghost"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Anterior
            </Button>
            <span className="hint">
              Página {page} de {totalPages}
            </span>
            <Button
              variant="ghost"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
            >
              Siguiente
            </Button>
          </div>
        ) : null}
      </div>
      <RecommendationModal open={recommendOpen} onClose={() => setRecommendOpen(false)} />
    </Shell>
  )
}
