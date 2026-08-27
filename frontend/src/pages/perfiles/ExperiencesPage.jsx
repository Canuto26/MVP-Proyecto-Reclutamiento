import { useState } from 'react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, Textarea } from '../../components/ui/Input.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import { createExperience, deleteExperience, fieldErrorsFromApi } from '../../lib/profile.js'
import { dateFromMonth, formatMonthRange } from '../../lib/profileLabels.js'

const EMPTY = {
  title: '',
  organization: '',
  startMonth: '',
  endMonth: '',
  description: '',
}

export function ExperiencesPage() {
  const { data, reload, loading, error } = useAspirantProfile()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const items = data?.experiences || []

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleAdd(event) {
    event.preventDefault()
    const nextErrors = {}
    if (!form.title.trim()) nextErrors.title = 'Ingresa el título del rol.'
    if (!form.organization.trim()) nextErrors.organization = 'Ingresa la organización.'
    if (!form.startMonth) nextErrors.startMonth = 'Ingresa la fecha de inicio.'
    if (form.endMonth && form.startMonth && form.endMonth < form.startMonth) {
      nextErrors.endMonth = 'La fecha de fin no puede ser anterior al inicio.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    try {
      await createExperience({
        title: form.title.trim(),
        organization: form.organization.trim(),
        startDate: dateFromMonth(form.startMonth),
        endDate: dateFromMonth(form.endMonth),
        description: form.description.trim() || null,
      })
      await reload()
      setForm(EMPTY)
      setErrors({})
    } catch (err) {
      setErrors({
        ...fieldErrorsFromApi(err),
        form: err.message || 'No se pudo agregar.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove(id) {
    setSaving(true)
    try {
      await deleteExperience(id)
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
        <p className="screen-tag">P4 · Experiencia</p>
        <h1>Experiencia</h1>
        <p className="muted">Prácticas, proyectos académicos o empleos relevantes.</p>

        {items.length === 0 ? (
          <div className="empty-state" style={{ margin: 'var(--space-5) 0' }}>
            <h2 className="empty-state__title">Sin entradas aún</h2>
            <p className="empty-state__text">Agrega una práctica, proyecto o empleo.</p>
          </div>
        ) : (
          <div className="item-list" style={{ margin: 'var(--space-5) 0' }}>
            {items.map((item) => (
              <article className="item" key={item.id}>
                <p className="item__title">{item.title}</p>
                <p className="item__meta">
                  {item.organization} · {formatMonthRange(item.startDate, item.endDate)}
                </p>
                {item.description ? <p className="item__body">{item.description}</p> : null}
                <Button
                  variant="ghost"
                  onClick={() => handleRemove(item.id)}
                  disabled={saving}
                >
                  Quitar
                </Button>
              </article>
            ))}
          </div>
        )}

        <form className="stack" onSubmit={handleAdd} noValidate>
          <Field label="Título del rol" htmlFor="rol" error={errors.title}>
            <Input
              id="rol"
              placeholder="Desarrollador frontend (práctica)"
              value={form.title}
              onChange={(event) => update('title', event.target.value)}
            />
          </Field>
          <Field label="Organización" htmlFor="org" error={errors.organization}>
            <Input
              id="org"
              value={form.organization}
              onChange={(event) => update('organization', event.target.value)}
            />
          </Field>
          <div className="field-grid field-grid--2">
            <Field label="Inicio" htmlFor="ini" error={errors.startMonth}>
              <Input
                id="ini"
                type="month"
                value={form.startMonth}
                onChange={(event) => update('startMonth', event.target.value)}
              />
            </Field>
            <Field
              label="Fin"
              htmlFor="fin"
              hint="Déjalo vacío si sigue vigente."
              error={errors.endMonth}
            >
              <Input
                id="fin"
                type="month"
                value={form.endMonth}
                onChange={(event) => update('endMonth', event.target.value)}
              />
            </Field>
          </div>
          <Field label="Descripción" htmlFor="desc">
            <Textarea
              id="desc"
              maxLength={500}
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
            />
          </Field>
          {errors.form ? <p className="field__error">{errors.form}</p> : null}
          <div className="btn-group">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Guardando…' : 'Agregar experiencia'}
            </Button>
            <Button variant="secondary" to="/perfil/editor">
              Volver
            </Button>
          </div>
        </form>
      </ProfileLoadState>
    </Shell>
  )
}
