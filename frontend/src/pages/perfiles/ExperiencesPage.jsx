import { useState } from 'react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, Textarea } from '../../components/ui/Input.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import {
  createExperience,
  deleteExperience,
  fieldErrorsFromApi,
  updateExperience,
} from '../../lib/profile.js'
import { KYC_NONE } from '../../lib/kycLabels.js'
import { dateFromMonth, formatMonthRange, monthFromDate } from '../../lib/profileLabels.js'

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
  const [editingId, setEditingId] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const items = data?.experiences || []

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function startEdit(item) {
    setEditingId(item.id)
    setForm({
      title: item.title || '',
      organization: item.organization || '',
      startMonth: monthFromDate(item.startDate),
      endMonth: monthFromDate(item.endDate),
      description: item.description || '',
    })
    setErrors({})
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(EMPTY)
    setErrors({})
  }

  async function handleSubmit(event) {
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

    const body = {
      title: form.title.trim(),
      organization: form.organization.trim(),
      startDate: dateFromMonth(form.startMonth),
      endDate: dateFromMonth(form.endMonth),
      description: form.description.trim() || null,
    }

    setSaving(true)
    try {
      if (editingId) await updateExperience(editingId, body)
      else await createExperience(body)
      await reload()
      setForm(EMPTY)
      setEditingId(null)
      setErrors({})
    } catch (err) {
      setErrors({
        ...fieldErrorsFromApi(err),
        form: err.message || (editingId ? 'No se pudo guardar.' : 'No se pudo agregar.'),
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove(id) {
    setSaving(true)
    try {
      await deleteExperience(id)
      if (editingId === id) cancelEdit()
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
        {data?.kycStatus && data.kycStatus !== KYC_NONE ? (
          <p className="hint">
            Al guardar un cambio, se solicita otra vez la verificación y el perfil vuelve a revisión.
          </p>
        ) : null}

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
                <div className="btn-group">
                  <Button variant="secondary" onClick={() => startEdit(item)} disabled={saving}>
                    Editar
                  </Button>
                  <Button variant="ghost" onClick={() => handleRemove(item.id)} disabled={saving}>
                    Quitar
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}

        <form className="stack" onSubmit={handleSubmit} noValidate>
          <h2>{editingId ? 'Editar experiencia' : 'Nueva experiencia'}</h2>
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
              {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Agregar experiencia'}
            </Button>
            {editingId ? (
              <Button type="button" variant="ghost" onClick={cancelEdit} disabled={saving}>
                Cancelar
              </Button>
            ) : null}
            <Button variant="secondary" to="/perfil/editor">
              Volver
            </Button>
          </div>
        </form>
      </ProfileLoadState>
    </Shell>
  )
}
