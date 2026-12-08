import { useState } from 'react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input } from '../../components/ui/Input.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import {
  createCertification,
  deleteCertification,
  fieldErrorsFromApi,
  updateCertification,
} from '../../lib/profile.js'
import { KYC_NONE } from '../../lib/kycLabels.js'

const EMPTY = {
  name: '',
  issuer: '',
  yearEarned: '',
  evidenceUrl: '',
}

export function CertificationsPage() {
  const { data, reload, loading, error } = useAspirantProfile()
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const items = data?.certifications || []

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function startEdit(item) {
    setEditingId(item.id)
    setForm({
      name: item.name || '',
      issuer: item.issuer || '',
      yearEarned: item.yearEarned ? String(item.yearEarned) : '',
      evidenceUrl: item.evidenceUrl || '',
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
    if (!form.name.trim()) nextErrors.name = 'Ingresa el nombre.'
    if (!form.issuer.trim()) nextErrors.issuer = 'Ingresa el emisor.'
    const year = Number(form.yearEarned)
    if (!Number.isInteger(year) || year < 1980 || year > 2100) {
      nextErrors.yearEarned = 'Ingresa un año válido.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const body = {
      name: form.name.trim(),
      issuer: form.issuer.trim(),
      yearEarned: year,
      evidenceUrl: form.evidenceUrl.trim() || null,
    }

    setSaving(true)
    try {
      if (editingId) await updateCertification(editingId, body)
      else await createCertification(body)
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
      await deleteCertification(id)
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
        <p className="screen-tag">P5 · Certificaciones</p>
        <h1>Certificaciones / evidencias</h1>
        <p className="muted">Prioriza URL de evidencia (Credly, Drive, PDF).</p>
        {data?.kycStatus && data.kycStatus !== KYC_NONE ? (
          <p className="hint">
            Al guardar un cambio, se solicita otra vez la verificación y el perfil vuelve a revisión.
          </p>
        ) : null}

        {items.length === 0 ? (
          <div className="empty-state" style={{ margin: 'var(--space-5) 0' }}>
            <h2 className="empty-state__title">Sin certificaciones</h2>
            <p className="empty-state__text">Agrega una certificación o evidencia de competencia.</p>
          </div>
        ) : (
          <div className="item-list" style={{ margin: 'var(--space-5) 0' }}>
            {items.map((item) => (
              <article className="item" key={item.id}>
                <p className="item__title">{item.name}</p>
                <p className="item__meta">
                  {item.issuer} · {item.yearEarned}
                </p>
                {item.evidenceUrl ? (
                  <p className="item__body">
                    <a href={item.evidenceUrl} target="_blank" rel="noreferrer">
                      {item.evidenceUrl}
                    </a>
                  </p>
                ) : null}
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
          <h2>{editingId ? 'Editar certificación' : 'Nueva certificación'}</h2>
          <Field label="Nombre" htmlFor="nombre" error={errors.name}>
            <Input
              id="nombre"
              placeholder="Fundamentos de redes"
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
            />
          </Field>
          <div className="field-grid field-grid--2">
            <Field label="Emisor" htmlFor="emisor" error={errors.issuer}>
              <Input
                id="emisor"
                value={form.issuer}
                onChange={(event) => update('issuer', event.target.value)}
              />
            </Field>
            <Field label="Año" htmlFor="anio" error={errors.yearEarned}>
              <Input
                id="anio"
                type="number"
                min="1980"
                max="2100"
                value={form.yearEarned}
                onChange={(event) => update('yearEarned', event.target.value)}
              />
            </Field>
          </div>
          <Field label="URL de evidencia" htmlFor="url" error={errors.evidenceUrl}>
            <Input
              id="url"
              type="url"
              placeholder="https://…"
              value={form.evidenceUrl}
              onChange={(event) => update('evidenceUrl', event.target.value)}
            />
          </Field>
          {errors.form ? <p className="field__error">{errors.form}</p> : null}
          <div className="btn-group">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Agregar'}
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
