import { useRef, useState } from 'react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Select } from '../../components/ui/Input.jsx'
import { CompetencyOptionGroups } from '../../components/ui/CompetencyOptionGroups.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import { createCompetency, deleteCompetency, fieldErrorsFromApi } from '../../lib/profile.js'
import { KYC_NONE } from '../../lib/kycLabels.js'
import { LEVEL_OPTIONS, levelLabel } from '../../lib/profileLabels.js'

export function CompetenciesPage() {
  const nameRef = useRef(null)
  const { data, reload, loading, error } = useAspirantProfile()
  const [form, setForm] = useState({ name: '', level: 'basico' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const items = data?.competencies || []

  async function handleAdd(event) {
    event.preventDefault()
    if (!form.name.trim()) {
      setErrors({ name: 'Selecciona una competencia.' })
      return
    }
    setSaving(true)
    try {
      await createCompetency({ name: form.name.trim(), level: form.level })
      await reload()
      setForm({ name: '', level: 'basico' })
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

  async function handleRemove(id) {
    setSaving(true)
    try {
      await deleteCompetency(id)
      await reload()
    } catch (err) {
      setErrors({ form: err.message || 'No se pudo quitar.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Shell
      nav={
        <Button variant="ghost" to="/perfil/editor">
          Volver al editor
        </Button>
      }
    >
      <ProfileLoadState loading={loading} error={error}>
        <p className="screen-tag">P3 · Competencias</p>
        <h1>Competencias técnicas</h1>
        <p className="muted">Nombre + nivel. Máx. 15 en el MVP.</p>
        {data?.kycStatus && data.kycStatus !== KYC_NONE ? (
          <p className="hint">
            Al guardar un cambio, se solicita otra vez la verificación y el perfil vuelve a revisión.
          </p>
        ) : null}

        <div className="chip-row" style={{ margin: 'var(--space-5) 0' }}>
          {items.map((item) => (
            <span className="chip" key={item.id}>
              {item.name} <span className="chip__level">{levelLabel(item.level)}</span>
              <button
                type="button"
                className="chip__remove"
                aria-label={`Quitar ${item.name}`}
                onClick={() => handleRemove(item.id)}
                disabled={saving}
              >
                ×
              </button>
            </span>
          ))}
          <button
            type="button"
            className="chip chip--ghost"
            onClick={() => nameRef.current?.focus()}
          >
            + Agregar
          </button>
        </div>

        <form className="stack" style={{ maxWidth: 420 }} onSubmit={handleAdd} noValidate>
          <Field label="Nueva competencia" htmlFor="comp" error={errors.name}>
            <Select
              ref={nameRef}
              id="comp"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            >
              <option value="">Selecciona</option>
              <CompetencyOptionGroups current={form.name} />
            </Select>
          </Field>
          <Field label="Nivel" htmlFor="nivel">
            <Select
              id="nivel"
              value={form.level}
              onChange={(event) => setForm((current) => ({ ...current, level: event.target.value }))}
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
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Guardando…' : 'Agregar'}
            </Button>
            <Button variant="secondary" to="/perfil/editor">
              Guardar y volver
            </Button>
          </div>
        </form>
      </ProfileLoadState>
    </Shell>
  )
}
