import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, Select, Textarea } from '../../components/ui/Input.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import {
  createCompetency,
  fieldErrorsFromApi,
  patchAspirantProfile,
} from '../../lib/profile.js'
import {
  AVAILABILITY_OPTIONS,
  COMPETENCY_CATALOG,
  LEVEL_OPTIONS,
  specialtyOptions,
  levelLabel,
} from '../../lib/profileLabels.js'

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
      setErrors({ name: 'Ingresa el nombre de la competencia.' })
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

  async function handleStep3(event) {
    event.preventDefault()
    if (!form.availabilityStatus) {
      setErrors({ availabilityStatus: 'Selecciona tu disponibilidad.' })
      return
    }
    setSaving(true)
    try {
      await patchAspirantProfile({ availabilityStatus: form.availabilityStatus })
      navigate('/perfil/editor')
    } catch (err) {
      setErrors({
        ...fieldErrorsFromApi(err),
        form: err.message || 'No se pudo guardar.',
      })
    } finally {
      setSaving(false)
    }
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
        <p className="screen-tag">P1 · Onboarding · Paso {step} de 3</p>
        <div className="progress__steps" aria-hidden="true">
          <div className={`progress__step ${step >= 1 ? 'is-active' : ''} ${step > 1 ? 'is-done' : ''}`} />
          <div className={`progress__step ${step >= 2 ? 'is-active' : ''} ${step > 2 ? 'is-done' : ''}`} />
          <div className={`progress__step ${step >= 3 ? 'is-active' : ''}`} />
        </div>

        {step === 1 ? (
          <>
            <h1>Arma tu perfil profesional</h1>
            <p className="muted">Empieza con un resumen corto. Puedes editarlo después.</p>
            <form className="stack" style={{ marginTop: 'var(--space-5)' }} onSubmit={handleStep1} noValidate>
              <Field
                label="Sobre ti / headline"
                htmlFor="headline"
                hint="Máx. 280 caracteres"
                error={errors.headline}
              >
                <Textarea
                  id="headline"
                  maxLength={280}
                  placeholder="Ej. Desarrollador web en formación, enfocado en React y Node.js."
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
              <div className="btn-group">
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Guardando…' : 'Continuar'}
                </Button>
                <Button variant="secondary" to="/inicio/aspirante">
                  Completar después
                </Button>
              </div>
            </form>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <h1>Especialidad y competencias</h1>
            <p className="muted">Elige un enfoque y agrega al menos una competencia técnica.</p>
            <form className="stack" style={{ marginTop: 'var(--space-5)' }} onSubmit={handleStep2} noValidate>
              <Field
                label="Especialidad principal"
                htmlFor="esp"
                error={errors.primarySpecialty}
              >
                <Select
                  id="esp"
                  value={form.primarySpecialty}
                  onChange={(event) => update('primarySpecialty', event.target.value)}
                >
                  <option value="">Selecciona</option>
                  {specialtyOptions(form.primarySpecialty).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="chip-row">
                {competencies.map((item) => (
                  <span className="chip" key={item.id}>
                    {item.name} <span className="chip__level">{levelLabel(item.level)}</span>
                  </span>
                ))}
              </div>

              <Field label="Nueva competencia" htmlFor="comp" error={errors.name}>
                <Input
                  id="comp"
                  list="catalogo"
                  placeholder="Ej. PostgreSQL"
                  value={form.name}
                  onChange={(event) => update('name', event.target.value)}
                />
                <datalist id="catalogo">
                  {COMPETENCY_CATALOG.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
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
              {errors.form ? <p className="field__error">{errors.form}</p> : null}
              <div className="btn-group">
                <Button type="button" variant="secondary" onClick={handleAddSkill} disabled={saving}>
                  Agregar
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  Continuar
                </Button>
              </div>
            </form>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <h1>Disponibilidad</h1>
            <p className="muted">Indica si estás abierto a oportunidades en el piloto.</p>
            <form className="stack" style={{ marginTop: 'var(--space-5)' }} onSubmit={handleStep3} noValidate>
              <Field
                label="Disponibilidad"
                htmlFor="disp"
                error={errors.availabilityStatus}
              >
                <Select
                  id="disp"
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
              {errors.form ? <p className="field__error">{errors.form}</p> : null}
              <div className="btn-group">
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Guardando…' : 'Ir al editor'}
                </Button>
                <Button variant="secondary" to="/inicio/aspirante">
                  Completar después
                </Button>
              </div>
            </form>
          </>
        ) : null}

        {step > 1 ? (
          <p className="hint" style={{ marginTop: 'var(--space-5)' }}>
            <Link to="/inicio/aspirante">Volver al inicio</Link>
          </p>
        ) : null}
      </ProfileLoadState>
    </Shell>
  )
}
