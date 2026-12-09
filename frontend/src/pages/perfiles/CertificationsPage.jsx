import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, Award, Link2 } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, Select } from '../../components/ui/Input.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import {
  createCertification,
  deleteCertification,
  fieldErrorsFromApi,
  updateCertification,
} from '../../lib/profile.js'
import { KYC_NONE } from '../../lib/kycLabels.js'
import '../../styles/components/certifications.css'

const YEAR_MIN = 1990
const YEAR_MAX = new Date().getFullYear()

const EMPTY = {
  name: '',
  issuer: '',
  yearEarned: '',
  evidenceUrl: '',
}

function yearChoices(current) {
  const years = []
  for (let year = YEAR_MAX; year >= YEAR_MIN; year -= 1) years.push(String(year))
  if (current && !years.includes(String(current))) years.unshift(String(current))
  return years
}

export function CertificationsPage() {
  const { data, reload, loading, error } = useAspirantProfile()
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const items = data?.certifications || []
  const needsReview = Boolean(data?.kycStatus && data.kycStatus !== KYC_NONE)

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
    if (!Number.isInteger(year) || year < YEAR_MIN || year > YEAR_MAX) {
      nextErrors.yearEarned = `El año debe estar entre ${YEAR_MIN} y ${YEAR_MAX}.`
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
    <Shell>
      <ProfileLoadState loading={loading} error={error}>
        <div className="certs">
          <Link className="certs__back" to="/perfil/editor">
            ← Volver al editor
          </Link>
          <h1>Certificaciones y evidencias</h1>
          <p className="certs__lead">
            Respalda tus conocimientos con certificados verificables (Credly, Google Drive, PDF
            público o plataformas educativas).
          </p>
          {needsReview ? (
            <p className="certs-alert" role="note">
              <AlertCircle aria-hidden="true" />
              <span>
                Al agregar, editar o eliminar una certificación, tu perfil pasará nuevamente a
                estado En revisión para validar la nueva evidencia.
              </span>
            </p>
          ) : null}

          {items.length === 0 ? (
            <p className="certs-empty">Todavía no hay certificaciones.</p>
          ) : (
            <ul className="certs-list">
              {items.map((item) => (
                <li className="certs-item" key={item.id}>
                  <div className="certs-item__who">
                    <span className="certs-medal" aria-hidden="true">
                      <Award />
                    </span>
                    <div>
                      <div className="certs-item__name">
                        <strong>{item.name}</strong>
                        {item.evidenceUrl ? (
                          <a href={item.evidenceUrl} target="_blank" rel="noreferrer">
                            Con evidencia ↗
                          </a>
                        ) : (
                          <span className="certs-badge">Sin enlace de soporte</span>
                        )}
                      </div>
                      <p>
                        {item.issuer} · {item.yearEarned}
                      </p>
                    </div>
                  </div>
                  <div className="certs-item__actions">
                    <button type="button" onClick={() => startEdit(item)} disabled={saving}>
                      Editar
                    </button>
                    <button
                      type="button"
                      className="certs-remove"
                      onClick={() => handleRemove(item.id)}
                      disabled={saving}
                    >
                      Quitar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form className="certs-form" onSubmit={handleSubmit} noValidate>
            <h2>{editingId ? 'Editar certificación' : 'Agregar nueva certificación'}</h2>
            <Field label="Nombre del certificado o curso" htmlFor="nombre" error={errors.name}>
              <Input
                id="nombre"
                placeholder="Ej. Fundamentos de Redes — CCNA"
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
              />
            </Field>
            <div className="certs-row">
              <Field label="Entidad emisora" htmlFor="emisor" error={errors.issuer}>
                <Input
                  id="emisor"
                  placeholder="Ej. Cisco, Coursera, Platzi, SENA"
                  value={form.issuer}
                  onChange={(event) => update('issuer', event.target.value)}
                />
              </Field>
              <Field label="Año de obtención" htmlFor="anio" error={errors.yearEarned}>
                <Select
                  id="anio"
                  value={form.yearEarned}
                  onChange={(event) => update('yearEarned', event.target.value)}
                >
                  <option value="">Selecciona</option>
                  {yearChoices(form.yearEarned).map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field
              label="URL de evidencia (recomendado)"
              htmlFor="url"
              error={errors.evidenceUrl}
              hint="Asegúrate de que el enlace sea público para que el moderador pueda revisarlo."
            >
              <span className="certs-url">
                <Link2 aria-hidden="true" />
                <Input
                  id="url"
                  type="url"
                  placeholder="https://…"
                  value={form.evidenceUrl}
                  onChange={(event) => update('evidenceUrl', event.target.value)}
                />
              </span>
            </Field>
            {errors.form ? <p className="field__error">{errors.form}</p> : null}
            <div className="certs-foot">
              {editingId ? (
                <button type="button" className="certs-cancel" onClick={cancelEdit} disabled={saving}>
                  Cancelar
                </button>
              ) : null}
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : '+ Agregar certificación'}
              </Button>
            </div>
          </form>
        </div>
      </ProfileLoadState>
    </Shell>
  )
}
