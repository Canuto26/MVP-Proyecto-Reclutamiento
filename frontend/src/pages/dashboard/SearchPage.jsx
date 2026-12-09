import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import '../../styles/components/search-form.css'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Checkbox } from '../../components/ui/Checkbox.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Select } from '../../components/ui/Input.jsx'
import { CompetencyOptionGroups } from '../../components/ui/CompetencyOptionGroups.jsx'
import { SpecialtyOptionGroups } from '../../components/ui/SpecialtyOptionGroups.jsx'
import { getSearch, saveSearch } from '../../lib/dashboard.js'
import {
  AVAILABILITY_OPTIONS,
  LEVEL_OPTIONS,
  WORK_MODALITY_OPTIONS,
  levelLabel,
} from '../../lib/profileLabels.js'

const EMPTY = {
  specialty: '',
  workModality: '',
  availabilityStatus: '',
  requiresExperience: false,
  requiresCertification: false,
  competencies: [],
  draftName: '',
  draftLevel: 'basico',
}

export function SearchPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let cancelled = false
    getSearch()
      .then((payload) => {
        if (cancelled || !payload.search) return
        const search = payload.search
        setForm((current) => ({
          ...current,
          specialty: search.specialty || '',
          workModality: search.workModality || '',
          availabilityStatus: search.availabilityStatus || '',
          requiresExperience: Boolean(search.requiresExperience),
          requiresCertification: Boolean(search.requiresCertification),
          competencies: Array.isArray(search.competencies) ? search.competencies : [],
        }))
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message || 'No se pudo cargar la búsqueda.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function addCompetency() {
    const name = form.draftName.trim()
    const nextErrors = {}
    if (!name) nextErrors.draftName = 'Selecciona una competencia.'
    else if (form.competencies.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      nextErrors.draftName = 'Esa competencia ya está en la búsqueda.'
    } else if (form.competencies.length >= 15) {
      nextErrors.draftName = 'Puedes indicar hasta 15 competencias.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    setForm((current) => ({
      ...current,
      draftName: '',
      competencies: [...current.competencies, { name, level: current.draftLevel }],
    }))
  }

  function removeCompetency(name) {
    setForm((current) => ({
      ...current,
      competencies: current.competencies.filter((item) => item.name !== name),
    }))
  }

  async function handleSave(event) {
    event.preventDefault()
    const nextErrors = {}
    if (!form.specialty) nextErrors.specialty = 'Selecciona la especialidad.'
    if (!form.workModality) nextErrors.workModality = 'Selecciona la modalidad.'
    if (!form.availabilityStatus) nextErrors.availabilityStatus = 'Selecciona la disponibilidad.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    try {
      await saveSearch({
        specialty: form.specialty,
        workModality: form.workModality,
        availabilityStatus: form.availabilityStatus,
        requiresExperience: form.requiresExperience,
        requiresCertification: form.requiresCertification,
        competencies: form.competencies,
      })
      navigate('/inicio/reclutador')
    } catch (err) {
      setErrors({ form: err.message || 'No se pudo guardar la búsqueda.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Shell wide nav={<Badge>Reclutador</Badge>}>
      <div className="search-form">
        <header>
          <Link className="search-form__back" to="/inicio/reclutador">
            ← Volver al inicio
          </Link>
          <h1>Definir perfil de búsqueda</h1>
          <p className="search-form__lead">
            Configura los requisitos técnicos y condiciones del talento que busca tu organización
            para agilizar tus recomendaciones.
          </p>
        </header>
        {loading ? <p className="muted">Cargando…</p> : null}
        {loadError ? <p className="field__error">{loadError}</p> : null}
        {!loading && !loadError ? (
          <form className="search-form" onSubmit={handleSave} noValidate>
            <section className="search-card" aria-labelledby="search-conditions">
              <h2 id="search-conditions">Condiciones y requisitos</h2>
              <Field label="Especialidad principal" htmlFor="especialidad" error={errors.specialty}>
                <Select
                  id="especialidad"
                  value={form.specialty}
                  onChange={(event) => update('specialty', event.target.value)}
                >
                  <option value="">Selecciona</option>
                  <SpecialtyOptionGroups current={form.specialty} />
                </Select>
              </Field>
              <div className="search-grid-2">
                <Field label="Modalidad" htmlFor="modalidad" error={errors.workModality}>
                  <Select
                    id="modalidad"
                    value={form.workModality}
                    onChange={(event) => update('workModality', event.target.value)}
                  >
                    <option value="">Selecciona</option>
                    {WORK_MODALITY_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="Disponibilidad del aspirante"
                  htmlFor="disponibilidad"
                  error={errors.availabilityStatus}
                >
                  <Select
                    id="disponibilidad"
                    value={form.availabilityStatus}
                    onChange={(event) => update('availabilityStatus', event.target.value)}
                  >
                    <option value="">Selecciona</option>
                    {AVAILABILITY_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="search-checks">
                <Checkbox
                  id="exige-experiencia"
                  checked={form.requiresExperience}
                  onChange={(event) => update('requiresExperience', event.target.checked)}
                >
                  Exige al menos una experiencia
                </Checkbox>
                <Checkbox
                  id="exige-certificacion"
                  checked={form.requiresCertification}
                  onChange={(event) => update('requiresCertification', event.target.checked)}
                >
                  Exige al menos una certificación
                </Checkbox>
              </div>
            </section>

            <section className="search-card" aria-labelledby="search-skills">
              <h2 id="search-skills">Competencias requeridas</h2>
              <p className="search-card__lead">
                Selecciona las habilidades clave y el nivel mínimo esperado.
              </p>
              <div className="search-add">
                <Field label="Competencia" htmlFor="competencia" error={errors.draftName}>
                  <Select
                    id="competencia"
                    value={form.draftName}
                    onChange={(event) => update('draftName', event.target.value)}
                  >
                    <option value="">Selecciona</option>
                    <CompetencyOptionGroups current={form.draftName} />
                  </Select>
                </Field>
                <Field label="Nivel" htmlFor="nivel">
                  <Select
                    id="nivel"
                    value={form.draftLevel}
                    onChange={(event) => update('draftLevel', event.target.value)}
                  >
                    {LEVEL_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <button type="button" className="search-add__button" onClick={addCompetency}>
                  + Agregar
                </button>
              </div>
              {form.competencies.length > 0 ? (
                <div className="search-pills">
                  {form.competencies.map((item) => (
                    <span className="search-pill" key={item.name}>
                      {item.name} · {levelLabel(item.level)}
                      <button type="button" onClick={() => removeCompetency(item.name)}>
                        <X aria-hidden="true" />
                        <span className="sr-only">Quitar {item.name}</span>
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </section>

            {errors.form ? <p className="field__error">{errors.form}</p> : null}
            <div className="search-footer">
              <Button variant="secondary" to="/candidatos">
                Ir a explorar candidatos
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar búsqueda'}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </Shell>
  )
}
