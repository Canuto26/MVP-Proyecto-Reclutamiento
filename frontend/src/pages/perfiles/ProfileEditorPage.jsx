import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { KycBadge } from '../../components/kyc/KycBadge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, Select, Textarea } from '../../components/ui/Input.jsx'
import { CompetencyOptionGroups } from '../../components/ui/CompetencyOptionGroups.jsx'
import { SpecialtyOptionGroups } from '../../components/ui/SpecialtyOptionGroups.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import { kycCtaLabel, kycEntryPath, KYC_NONE } from '../../lib/kycLabels.js'
import { fieldErrorsFromApi, downloadAspirantCv, patchAspirantProfile, uploadAspirantCv } from '../../lib/profile.js'
import { validatePersonName } from '../../lib/auth.js'
import {
  AVAILABILITY_OPTIONS,
  EMPLOYMENT_OPTIONS,
  SECTOR_OPTIONS,
  TECHNOLOGY_MAX,
  WORK_MODALITY_OPTIONS,
} from '../../lib/profileLabels.js'
import { PortfolioFrame } from '../../components/profile/PortfolioFrame.jsx'

function CheckItem({ label, ready }) {
  return (
    <li>
      <span>{label}</span>
      <span className={ready ? 'ok' : 'pending'}>{ready ? 'Listo' : 'Pendiente'}</span>
    </li>
  )
}

function sectionMeta(count, emptyLabel) {
  if (!count) return emptyLabel
  return count === 1 ? '1 agregada' : `${count} agregadas`
}

export function ProfileEditorPage() {
  const { data, setData, loading, error } = useAspirantProfile()
  const [form, setForm] = useState({
    fullName: '',
    headline: '',
    primarySpecialty: '',
    availabilityStatus: '',
    workModality: '',
    linkedinUrl: '',
    githubUrl: '',
    portfolioUrl: '',
    graduationYear: '',
    employmentStatus: '',
    sector: '',
    technologies: [],
  })
  const [draftTechnology, setDraftTechnology] = useState('')
  const [errors, setErrors] = useState({})
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [cvFile, setCvFile] = useState(null)
  const [cvInputKey, setCvInputKey] = useState(0)
  const [cvError, setCvError] = useState('')
  const [cvUploading, setCvUploading] = useState(false)

  useEffect(() => {
    if (!data?.profile) return
    setForm({
      fullName: data.profile.fullName || '',
      headline: data.profile.headline || '',
      primarySpecialty: data.profile.primarySpecialty || '',
      availabilityStatus: data.profile.availabilityStatus || '',
      workModality: data.profile.workModality || '',
      linkedinUrl: data.profile.linkedinUrl || '',
      githubUrl: data.profile.githubUrl || '',
      portfolioUrl: data.profile.portfolioUrl || '',
      graduationYear: data.profile.graduationYear ? String(data.profile.graduationYear) : '',
      employmentStatus: data.profile.employmentStatus || '',
      sector: data.profile.sector || '',
      technologies: data.profile.technologies || [],
    })
  }, [data])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setSaved(false)
  }

  async function handleSave(event) {
    event.preventDefault()
    const nameError = validatePersonName(form.fullName, 'Ingresa tu nombre completo.')
    if (nameError) {
      setErrors({ fullName: nameError })
      return
    }
    if (data?.profile?.academicStatus === 'egresado') {
      const year = form.graduationYear.trim()
      if (year && !/^\d{4}$/.test(year)) {
        setErrors({ graduationYear: 'El año de grado no es válido.' })
        return
      }
    }
    setSaving(true)
    try {
      const body = {
        fullName: form.fullName.trim(),
        headline: form.headline.trim() || null,
        primarySpecialty: form.primarySpecialty || null,
        availabilityStatus: form.availabilityStatus || null,
        workModality: form.workModality || null,
        linkedinUrl: form.linkedinUrl.trim() || null,
        githubUrl: form.githubUrl.trim() || null,
        portfolioUrl: form.portfolioUrl.trim() || null,
      }
      if (data?.profile?.academicStatus === 'egresado') {
        body.graduationYear = form.graduationYear.trim() ? Number(form.graduationYear) : null
        body.employmentStatus = form.employmentStatus || null
        body.sector = form.sector || null
        body.technologies = form.technologies
      }
      const payload = await patchAspirantProfile(body)
      setData(payload)
      setErrors({})
      setSaved(true)
    } catch (err) {
      setSaved(false)
      setErrors({
        ...fieldErrorsFromApi(err),
        form: err.message || 'No se pudo guardar.',
      })
    } finally {
      setSaving(false)
    }
  }

  function addTechnology() {
    const name = draftTechnology.trim()
    if (!name) {
      setErrors((current) => ({ ...current, technologies: 'Selecciona una tecnología.' }))
      return
    }
    if (form.technologies.some((item) => item.toLowerCase() === name.toLowerCase())) {
      setErrors((current) => ({ ...current, technologies: 'Esa tecnología ya está en el perfil.' }))
      return
    }
    if (form.technologies.length >= TECHNOLOGY_MAX) {
      setErrors((current) => ({
        ...current,
        technologies: `Puedes registrar hasta ${TECHNOLOGY_MAX} tecnologías.`,
      }))
      return
    }
    update('technologies', [...form.technologies, name])
    setDraftTechnology('')
    setErrors((current) => ({ ...current, technologies: '' }))
  }

  function removeTechnology(name) {
    update(
      'technologies',
      form.technologies.filter((item) => item !== name),
    )
  }

  async function handleCvSubmit(event) {
    event.preventDefault()
    if (!cvFile) {
      setCvError('Elige un PDF.')
      return
    }
    setCvUploading(true)
    setCvError('')
    try {
      const result = await uploadAspirantCv(cvFile)
      setData((current) => ({
        ...current,
        profile: { ...current.profile, cv: result.cv },
        kycStatus: result.kycStatus || current.kycStatus,
      }))
      setCvFile(null)
      setCvInputKey((current) => current + 1)
    } catch (err) {
      setCvError(err.message || 'No se pudo adjuntar el PDF.')
    } finally {
      setCvUploading(false)
    }
  }

  const flags = data?.flags || {}
  const counts = data?.counts || {}
  const readyForKyc = Boolean(data?.readyForKyc)
  const pct = data?.completenessPct ?? 0
  const kycStatus = data?.kycStatus || KYC_NONE
  const canOpenKyc = readyForKyc || kycStatus !== KYC_NONE

  return (
    <Shell
      wide
      nav={
        <>
          <KycBadge status={kycStatus} />
          <Button variant="ghost" to="/inicio/aspirante">
            Inicio
          </Button>
        </>
      }
    >
      <ProfileLoadState loading={loading} error={error}>
        <p className="screen-tag">P2 · Editor perfil</p>
        <div className="row row--between" style={{ marginBottom: 'var(--space-5)' }}>
          <div>
            <h1>Tu perfil</h1>
            <p className="muted" style={{ margin: 0 }}>
              Puedes seguir editando cuando quieras.
            </p>
            {kycStatus !== KYC_NONE ? (
              <p className="hint" style={{ margin: 'var(--space-2) 0 0' }}>
                Al guardar un cambio, se solicita otra vez la verificación y el perfil vuelve a revisión.
              </p>
            ) : null}
          </div>
          <div className="btn-group">
            <Button variant="secondary" to="/perfil/vista-previa">
              Vista previa
            </Button>
            {canOpenKyc ? (
              <Button variant="primary" to={kycEntryPath(kycStatus)}>
                {kycCtaLabel(kycStatus)}
              </Button>
            ) : (
              <Button variant="primary" disabled>
                Solicitar verificación
              </Button>
            )}
          </div>
        </div>

        <div className="progress" style={{ marginBottom: 'var(--space-6)', maxWidth: 420 }}>
          <div className="progress__meta">
            <span>Completado</span>
            <strong>{pct}%</strong>
          </div>
          <div className="progress__track">
            <div className="progress__fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="field-grid field-grid--2" style={{ alignItems: 'start' }}>
          <form className="stack" onSubmit={handleSave} noValidate>
            <Field label="Nombre" htmlFor="nombre" error={errors.fullName}>
              <Input
                id="nombre"
                value={form.fullName}
                maxLength={150}
                onChange={(event) => update('fullName', event.target.value)}
              />
            </Field>
            <Field label="Resumen" htmlFor="resumen" error={errors.headline}>
              <Textarea
                id="resumen"
                maxLength={280}
                value={form.headline}
                onChange={(event) => update('headline', event.target.value)}
              />
            </Field>
            <Field label="Especialidad principal" htmlFor="esp">
              <Select
                id="esp"
                value={form.primarySpecialty}
                onChange={(event) => update('primarySpecialty', event.target.value)}
              >
                <option value="">Selecciona</option>
                <SpecialtyOptionGroups current={form.primarySpecialty} />
              </Select>
            </Field>
            <Field label="Disponibilidad" htmlFor="disp">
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
            <Field label="Modalidad" htmlFor="mod">
              <Select
                id="mod"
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
            <div className="field-grid field-grid--2">
              <Field label="LinkedIn (opcional)" htmlFor="li" error={errors.linkedinUrl}>
                <Input
                  id="li"
                  placeholder="https://linkedin.com/in/…"
                  value={form.linkedinUrl}
                  onChange={(event) => update('linkedinUrl', event.target.value)}
                />
              </Field>
              <Field label="GitHub (opcional)" htmlFor="gh" error={errors.githubUrl}>
                <Input
                  id="gh"
                  placeholder="https://github.com/…"
                  value={form.githubUrl}
                  onChange={(event) => update('githubUrl', event.target.value)}
                />
              </Field>
              <div className="field-grid__wide">
                <Field
                  label="Portafolio (opcional)"
                  htmlFor="pf"
                  error={errors.portfolioUrl}
                  hint="Enlace público. Al guardar, el recuadro muestra la página si el sitio lo permite."
                >
                  <Input
                    id="pf"
                    placeholder="https://…"
                    value={form.portfolioUrl}
                    onChange={(event) => update('portfolioUrl', event.target.value)}
                  />
                </Field>
                {form.portfolioUrl.trim() &&
                form.portfolioUrl.trim() === (data?.profile?.portfolioUrl || '') ? (
                  <PortfolioFrame
                    url={data.profile.portfolioUrl}
                    frameable={Boolean(data.profile.portfolioFrameable)}
                  />
                ) : null}
              </div>
            </div>
            {data?.profile?.academicStatus === 'egresado' ? (
              <fieldset className="stack" style={{ border: 0, margin: 0, padding: 0 }}>
                <legend className="field__label">Datos de egresado</legend>
                <Field label="Año de grado" htmlFor="grado" error={errors.graduationYear}>
                  <Input
                    id="grado"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="2024"
                    value={form.graduationYear}
                    onChange={(event) => update('graduationYear', event.target.value)}
                  />
                </Field>
                <Field label="Situación laboral" htmlFor="empleo" error={errors.employmentStatus}>
                  <Select
                    id="empleo"
                    value={form.employmentStatus}
                    onChange={(event) => update('employmentStatus', event.target.value)}
                  >
                    <option value="">Selecciona</option>
                    {EMPLOYMENT_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Sector" htmlFor="sector" error={errors.sector}>
                  <Select
                    id="sector"
                    value={form.sector}
                    onChange={(event) => update('sector', event.target.value)}
                  >
                    <option value="">Selecciona</option>
                    {SECTOR_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Tecnologías" htmlFor="tecnologia" error={errors.technologies}>
                  <Select
                    id="tecnologia"
                    value={draftTechnology}
                    onChange={(event) => setDraftTechnology(event.target.value)}
                  >
                    <option value="">Selecciona</option>
                    <CompetencyOptionGroups current={draftTechnology} />
                  </Select>
                </Field>
                <Button type="button" variant="secondary" onClick={addTechnology}>
                  Agregar tecnología
                </Button>
                {form.technologies.length > 0 ? (
                  <div className="chip-row">
                    {form.technologies.map((item) => (
                      <button
                        key={item}
                        type="button"
                        className="chip"
                        onClick={() => removeTechnology(item)}
                      >
                        {item} <span className="chip__level">Quitar</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="muted">Sin tecnologías aún.</p>
                )}
              </fieldset>
            ) : null}
            {errors.form ? <p className="field__error">{errors.form}</p> : null}
            {saved ? <p className="hint">Cambios guardados.</p> : null}
            <Button type="submit" variant="primary" disabled={saving} style={{ alignSelf: 'start' }}>
              {saving ? 'Guardando…' : 'Guardar'}
            </Button>
          </form>

          <form className="stack" onSubmit={handleCvSubmit} style={{ marginTop: 'var(--space-6)' }}>
            <h2 style={{ fontSize: '1.2rem' }}>Hoja de vida</h2>
            <p className="hint" style={{ margin: 0 }}>
              PDF complementario. El reclutador lo descarga después de registrar interés.
            </p>
            {data?.profile?.cv ? (
              <p className="hint" style={{ margin: 0 }}>
                Archivo actual: {data.profile.cv.fileName}
              </p>
            ) : (
              <p className="muted" style={{ margin: 0 }}>Todavía no hay un PDF.</p>
            )}
            <Field label="Archivo PDF" htmlFor="hoja" error={cvError}>
              <Input
                key={cvInputKey}
                id="hoja"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => setCvFile(event.target.files?.[0] || null)}
              />
            </Field>
            <Button type="submit" variant="secondary" disabled={cvUploading} style={{ alignSelf: 'start' }}>
              {cvUploading ? 'Adjuntando…' : 'Adjuntar PDF'}
            </Button>
            {data?.profile?.cv ? (
              <Button
                type="button"
                variant="ghost"
                disabled={cvUploading}
                style={{ alignSelf: 'start' }}
                onClick={() => downloadAspirantCv().catch((err) => setCvError(err.message))}
              >
                Descargar PDF
              </Button>
            ) : null}
          </form>

          <div className="stack">
            <h2 style={{ fontSize: '1.2rem' }}>Secciones</h2>
            <div className="section-links">
              <Link className="section-link" to="/perfil/competencias">
                <div>
                  <p className="section-link__title">Competencias</p>
                  <p className="section-link__meta">
                    {sectionMeta(counts.competencies, 'Pendiente')}
                  </p>
                </div>
                <span className="section-link__arrow">→</span>
              </Link>
              <Link className="section-link" to="/perfil/experiencia">
                <div>
                  <p className="section-link__title">Experiencia</p>
                  <p className="section-link__meta">
                    {sectionMeta(counts.experiences, 'Pendiente')}
                  </p>
                </div>
                <span className="section-link__arrow">→</span>
              </Link>
              <Link className="section-link" to="/perfil/certificaciones">
                <div>
                  <p className="section-link__title">Certificaciones / evidencias</p>
                  <p className="section-link__meta">
                    {sectionMeta(counts.certifications, 'Pendiente')}
                  </p>
                </div>
                <span className="section-link__arrow">→</span>
              </Link>
            </div>
            <ul className="checklist">
              <CheckItem label="Datos base" ready={Boolean(data?.profile?.fullName)} />
              <CheckItem label="Resumen" ready={flags.hasHeadline} />
              <CheckItem label="Especialidad" ready={flags.hasSpecialty} />
              <CheckItem label="Competencias (≥1)" ready={flags.hasCompetency} />
              <CheckItem label="Disponibilidad" ready={flags.hasAvailability} />
              <CheckItem label="Experiencia o certificación" ready={flags.hasEvidence} />
            </ul>
            {!readyForKyc ? (
              <p className="hint">
                Completa el checklist para habilitar la solicitud de verificación.
              </p>
            ) : null}
          </div>
        </div>
      </ProfileLoadState>
    </Shell>
  )
}
