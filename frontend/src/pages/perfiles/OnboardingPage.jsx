import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { Button } from '../../components/ui/Button.jsx'
import '../../styles/components/onboarding.css'
import { Field } from '../../components/ui/Field.jsx'
import { Input, Select, Textarea } from '../../components/ui/Input.jsx'
import { CompetencyOptionGroups } from '../../components/ui/CompetencyOptionGroups.jsx'
import { SpecialtyOptionGroups } from '../../components/ui/SpecialtyOptionGroups.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import {
  createCompetency,
  deleteCompetency,
  fieldErrorsFromApi,
  patchAspirantProfile,
} from '../../lib/profile.js'
import { LEVEL_OPTIONS, levelLabel } from '../../lib/profileLabels.js'

const STEP_NAMES = {
  1: 'Presentación',
  2: 'Habilidades',
  3: 'Preferencias',
}

const AVAILABILITY_CARDS = [
  { value: 'disponible', label: 'Disponible de inmediato' },
  { value: 'abierto', label: 'Abierto a ofertas' },
  { value: 'no_disponible', label: 'No disponible por ahora' },
]

const MODALITY_CARDS = [
  { value: 'presencial', label: 'Presencial' },
  { value: 'remoto', label: 'Remoto' },
  { value: 'hibrido', label: 'Híbrido' },
]

export function OnboardingPage() {
  const navigate = useNavigate()
  const { data, setData, loading, error, reload } = useAspirantProfile()
  const [step, setStep] = useState(1)
  const [form, setForm] = useState({
    headline: '',
    city: 'Ubaté',
    primarySpecialty: '',
    name: '',
    level: 'basico',
    availabilityStatus: '',
    workModality: '',
  })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    if (!data?.profile || hydrated) return
    setForm((current) => ({
      ...current,
      headline: data.profile.headline || '',
      city: data.profile.city || 'Ubaté',
      primarySpecialty: data.profile.primarySpecialty || '',
      availabilityStatus: data.profile.availabilityStatus || '',
      workModality: data.profile.workModality || '',
    }))
    setHydrated(true)
  }, [data, hydrated])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleStep1(event) {
    event.preventDefault()
    if (!form.headline.trim()) {
      setErrors({ headline: 'Ingresa un resumen corto.' })
      return
    }
    setSaving(true)
    try {
      const payload = await patchAspirantProfile({
        headline: form.headline.trim(),
        city: form.city.trim() || null,
      })
      setData(payload)
      setErrors({})
      setStep(2)
    } catch (err) {
      setErrors({
        ...fieldErrorsFromApi(err),
        form: err.message || 'No se pudo guardar.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleAddSkill(event) {
    event.preventDefault()
    if (!form.name.trim()) {
      setErrors({ name: 'Selecciona una competencia.' })
      return
    }
    setSaving(true)
    try {
      await createCompetency({ name: form.name.trim(), level: form.level })
      const payload = await reload()
      setData(payload)
      update('name', '')
      setErrors({})
    } catch (err) {
      if (err.code === 'COMPETENCY_EXISTS') {
        setErrors({ name: 'Ya registraste esta competencia.' })
      } else if (err.code === 'COMPETENCY_LIMIT') {
        setErrors({ name: err.message })
      } else {
        setErrors({
          ...fieldErrorsFromApi(err),
          form: err.message || 'No se pudo agregar.',
        })
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleStep2(event) {
    event.preventDefault()
    const nextErrors = {}
    if (!form.primarySpecialty) nextErrors.primarySpecialty = 'Selecciona tu especialidad.'
    if ((data?.counts?.competencies || 0) < 1) {
      nextErrors.name = 'Agrega al menos una competencia.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    try {
      const payload = await patchAspirantProfile({
        primarySpecialty: form.primarySpecialty,
      })
      setData(payload)
      setStep(3)
    } catch (err) {
      setErrors({
        ...fieldErrorsFromApi(err),
        form: err.message || 'No se pudo guardar.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleRemoveSkill(id) {
    setSaving(true)
    try {
      await deleteCompetency(id)
      const payload = await reload()
      setData(payload)
      setErrors({})
    } catch (err) {
      setErrors({ form: err.message || 'No se pudo quitar.' })
    } finally {
      setSaving(false)
    }
  }

  async function handleStep3(event) {
    event.preventDefault()
    const nextErrors = {}
    if (!form.availabilityStatus) nextErrors.availabilityStatus = 'Selecciona tu disponibilidad.'
    if (!form.workModality) nextErrors.workModality = 'Selecciona la modalidad.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    setSaving(true)
    try {
      await patchAspirantProfile({
        availabilityStatus: form.availabilityStatus,
        workModality: form.workModality,
      })
      navigate('/inicio/aspirante')
    } catch (err) {
      setErrors({
        ...fieldErrorsFromApi(err),
        form: err.message || 'No se pudo guardar.',
      })
    } finally {
      setSaving(false)
    }
  }

  function goBack() {
    setErrors({})
    setStep((current) => Math.max(1, current - 1))
  }

  const competencies = data?.competencies || []

  return (
    <Shell
      nav={
        <Button variant="ghost" to="/inicio/aspirante">
          Completar después
        </Button>
      }
    >
      <ProfileLoadState loading={loading} error={error}>
        <div className="onboard">
          <p className="onboard__step">
            Paso {step} de 3 · {STEP_NAMES[step]}
          </p>
          <div className="progress__steps" aria-hidden="true">
            <div className={`progress__step ${step >= 1 ? 'is-active' : ''} ${step > 1 ? 'is-done' : ''}`} />
            <div className={`progress__step ${step >= 2 ? 'is-active' : ''} ${step > 2 ? 'is-done' : ''}`} />
            <div className={`progress__step ${step >= 3 ? 'is-active' : ''}`} />
          </div>

          {step === 1 ? (
            <section className="onboard-card">
              <h1>Arma tu perfil profesional</h1>
              <p className="onboard__lead">Empieza con un resumen corto. Puedes editarlo después.</p>
              <form onSubmit={handleStep1} noValidate>
                <Field
                  label="Titular profesional"
                  htmlFor="headline"
                  error={errors.headline}
                  action={<span className="onboard-count">{form.headline.length} / 280</span>}
                >
                  <Textarea
                    id="headline"
                    rows={3}
                    maxLength={280}
                    placeholder="Ej. Estudiante de 8.º semestre enfocado en desarrollo frontend y bases de datos"
                    value={form.headline}
                    onChange={(event) => update('headline', event.target.value)}
                  />
                </Field>
                <Field label="Ciudad / municipio" htmlFor="ciudad">
                  <Input
                    id="ciudad"
                    type="text"
                    value={form.city}
                    onChange={(event) => update('city', event.target.value)}
                  />
                </Field>
                {errors.form ? <p className="field__error">{errors.form}</p> : null}
                <div className="onboard-foot">
                  <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? 'Guardando…' : 'Continuar →'}
                  </Button>
                </div>
              </form>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="onboard-card">
              <h1>Especialidad y competencias</h1>
              <p className="onboard__lead">Elige un enfoque y agrega al menos una competencia técnica.</p>
              <form onSubmit={handleStep2} noValidate>
                <Field label="Especialidad principal" htmlFor="esp" error={errors.primarySpecialty}>
                  <Select
                    id="esp"
                    value={form.primarySpecialty}
                    onChange={(event) => update('primarySpecialty', event.target.value)}
                  >
                    <option value="">Selecciona</option>
                    <SpecialtyOptionGroups current={form.primarySpecialty} />
                  </Select>
                </Field>

                <div className="onboard-skill">
                  <Field label="Competencia" htmlFor="comp" error={errors.name}>
                    <Select
                      id="comp"
                      value={form.name}
                      onChange={(event) => update('name', event.target.value)}
                    >
                      <option value="">Selecciona</option>
                      <CompetencyOptionGroups current={form.name} />
                    </Select>
                  </Field>
                  <Field label="Nivel" htmlFor="nivel">
                    <Select
                      id="nivel"
                      value={form.level}
                      onChange={(event) => update('level', event.target.value)}
                    >
                      {LEVEL_OPTIONS.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <button type="button" className="onboard-add" onClick={handleAddSkill} disabled={saving}>
                    + Agregar
                  </button>
                </div>

                {competencies.length > 0 ? (
                  <ul className="onboard-chips">
                    {competencies.map((item) => (
                      <li key={item.id}>
                        {item.name} · {levelLabel(item.level)}
                        <button
                          type="button"
                          aria-label={`Quitar ${item.name}`}
                          onClick={() => handleRemoveSkill(item.id)}
                          disabled={saving}
                        >
                          ✕
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {errors.form ? <p className="field__error">{errors.form}</p> : null}
                <div className="onboard-foot">
                  <button type="button" className="onboard-prev" onClick={goBack}>
                    ← Anterior
                  </button>
                  <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? 'Guardando…' : 'Continuar →'}
                  </Button>
                </div>
              </form>
            </section>
          ) : null}

          {step === 3 ? (
            <section className="onboard-card">
              <h1>Disponibilidad</h1>
              <p className="onboard__lead">
                Indica si estás abierto a oportunidades laborales o de práctica.
              </p>
              <form onSubmit={handleStep3} noValidate>
                <div className="onboard-pair">
                  <fieldset className="onboard-choices">
                    <legend>Disponibilidad</legend>
                    {AVAILABILITY_CARDS.map((item) => (
                      <label
                        key={item.value}
                        className={
                          form.availabilityStatus === item.value
                            ? 'onboard-choice is-on'
                            : 'onboard-choice'
                        }
                      >
                        <input
                          type="radio"
                          name="disponibilidad"
                          value={item.value}
                          checked={form.availabilityStatus === item.value}
                          onChange={() => update('availabilityStatus', item.value)}
                        />
                        {item.label}
                      </label>
                    ))}
                    {errors.availabilityStatus ? (
                      <p className="field__error">{errors.availabilityStatus}</p>
                    ) : null}
                  </fieldset>
                  <fieldset className="onboard-choices">
                    <legend>Modalidad preferida</legend>
                    {MODALITY_CARDS.map((item) => (
                      <label
                        key={item.value}
                        className={form.workModality === item.value ? 'onboard-choice is-on' : 'onboard-choice'}
                      >
                        <input
                          type="radio"
                          name="modalidad"
                          value={item.value}
                          checked={form.workModality === item.value}
                          onChange={() => update('workModality', item.value)}
                        />
                        {item.label}
                      </label>
                    ))}
                    {errors.workModality ? <p className="field__error">{errors.workModality}</p> : null}
                  </fieldset>
                </div>
                {errors.form ? <p className="field__error">{errors.form}</p> : null}
                <div className="onboard-foot">
                  <button type="button" className="onboard-prev" onClick={goBack}>
                    ← Anterior
                  </button>
                  <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? 'Guardando…' : 'Finalizar y ver mi perfil'}
                  </Button>
                </div>
              </form>
            </section>
          ) : null}
        </div>
      </ProfileLoadState>
    </Shell>
  )
}
