import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Link2 } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import '../../styles/components/company.css'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, Select, Textarea } from '../../components/ui/Input.jsx'
import { fieldErrorsFromApi, getRecruiterProfile, patchRecruiterProfile } from '../../lib/profile.js'
import { validatePersonName } from '../../lib/auth.js'
import { ORG_TYPE_OPTIONS } from '../../lib/profileLabels.js'

const EMPTY = {
  contactName: '',
  companyName: '',
  contactRole: '',
  orgType: '',
  zone: '',
  websiteUrl: '',
  description: '',
}

export function CompanyPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let cancelled = false
    getRecruiterProfile()
      .then((payload) => {
        if (cancelled) return
        const profile = payload.profile || {}
        setForm({
          contactName: profile.contactName || '',
          companyName: profile.companyName || '',
          contactRole: profile.contactRole || '',
          orgType: profile.orgType || '',
          zone: profile.zone || '',
          websiteUrl: profile.websiteUrl || '',
          description: profile.description || '',
        })
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message || 'No se pudo cargar el perfil.')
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

  async function handleSave(event) {
    event.preventDefault()
    const nextErrors = {}
    const nameError = validatePersonName(form.contactName, 'Ingresa el nombre del contacto.')
    if (nameError) nextErrors.contactName = nameError
    if (!form.companyName.trim()) nextErrors.companyName = 'Ingresa el nombre de la empresa.'
    if (form.description.length > 280) {
      nextErrors.description = 'La descripción no puede superar 280 caracteres.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    try {
      await patchRecruiterProfile({
        contactName: form.contactName.trim(),
        companyName: form.companyName.trim(),
        contactRole: form.contactRole.trim() || null,
        orgType: form.orgType || null,
        zone: form.zone.trim() || null,
        websiteUrl: form.websiteUrl.trim() || null,
        description: form.description.trim() || null,
      })
      navigate('/inicio/reclutador')
    } catch (err) {
      setErrors({
        ...fieldErrorsFromApi(err),
        form: err.message || 'No se pudo guardar.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Shell
      nav={
        <>
          <Badge>Reclutador</Badge>
          <Button variant="ghost" to="/inicio/reclutador">
            Inicio
          </Button>
        </>
      }
    >
      <div className="company">
        <div>
          <Link className="company__back" to="/inicio/reclutador">
            ← Volver al inicio
          </Link>
          <h1>Perfil de tu organización</h1>
          <p className="company__lead">
            Esta información identifica a tu empresa cuando envías mensajes de interés a los
            aspirantes.
          </p>
        </div>

        {loading ? <p className="muted">Cargando…</p> : null}
        {loadError ? <p className="field__error">{loadError}</p> : null}

        {!loading && !loadError ? (
          <form className="company-card" onSubmit={handleSave} noValidate>
            <div className="company-block company-block--org">
              <h2>Datos de la empresa</h2>
              <div className="company-grid">
                <Field label="Nombre de la empresa / iniciativa" htmlFor="empresa" error={errors.companyName}>
                  <Input
                    id="empresa"
                    value={form.companyName}
                    maxLength={200}
                    onChange={(event) => update('companyName', event.target.value)}
                  />
                </Field>
                <Field label="Tipo de organización" htmlFor="sector">
                  <Select
                    id="sector"
                    value={form.orgType}
                    onChange={(event) => update('orgType', event.target.value)}
                  >
                    <option value="">Selecciona</option>
                    {ORG_TYPE_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Municipio / zona" htmlFor="zona">
                  <Input
                    id="zona"
                    placeholder="Ej. Ubaté, Bogotá, Remoto"
                    value={form.zone}
                    onChange={(event) => update('zone', event.target.value)}
                  />
                </Field>
                <Field label="Sitio web o LinkedIn" htmlFor="web" error={errors.websiteUrl}>
                  <div className="company-url">
                    <Link2 aria-hidden="true" />
                    <Input
                      id="web"
                      type="url"
                      placeholder="https://linkedin.com/company/..."
                      value={form.websiteUrl}
                      onChange={(event) => update('websiteUrl', event.target.value)}
                    />
                  </div>
                </Field>
              </div>
              <Field
                label="Descripción corta"
                htmlFor="desc"
                action={<span className="company-count">{form.description.length} / 280</span>}
                error={errors.description}
              >
                <Textarea
                  id="desc"
                  maxLength={280}
                  value={form.description}
                  onChange={(event) => update('description', event.target.value)}
                />
              </Field>
            </div>

            <div className="company-block">
              <h2>Persona de contacto</h2>
              <div className="company-grid">
                <Field label="Nombre del contacto" htmlFor="contacto" error={errors.contactName}>
                  <Input
                    id="contacto"
                    value={form.contactName}
                    maxLength={150}
                    onChange={(event) => update('contactName', event.target.value)}
                  />
                </Field>
                <Field label="Cargo en la organización" htmlFor="cargo">
                  <Input
                    id="cargo"
                    value={form.contactRole}
                    maxLength={120}
                    onChange={(event) => update('contactRole', event.target.value)}
                  />
                </Field>
              </div>
            </div>

            {errors.form ? <p className="field__error">{errors.form}</p> : null}
            <div className="company-footer">
              <Button variant="secondary" to="/inicio/reclutador">
                Cancelar
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar cambios'}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </Shell>
  )
}
