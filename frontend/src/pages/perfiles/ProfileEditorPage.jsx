import { useEffect, useState } from 'react'
import '../../styles/components/editor.css'
import { Link } from 'react-router-dom'
import { Check, FileUp, Globe, X } from 'lucide-react'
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

const HEADLINE_MAX = 280

function LinkedinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4.98 3.5A2.5 2.5 0 1 1 2.5 1a2.5 2.5 0 0 1 2.48 2.5zM.5 8.5h4V24h-4V8.5zM8.5 8.5h3.8v2.1h.06c.53-1 1.84-2.1 3.78-2.1 4.06 0 4.81 2.67 4.81 6.14V24h-4v-7.7c0-1.84-.03-4.2-2.56-4.2-2.56 0-2.95 2-2.95 4.06V24h-4V8.5z"
      />
    </svg>
  )
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2C6.48 2 2 6.58 2 12.26c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.87-.01-1.71-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.36 1.12 2.94.86.09-.67.35-1.12.63-1.38-2.22-.26-4.55-1.14-4.55-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05a9.3 9.3 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.04 10.04 0 0 0 22 12.26C22 6.58 17.52 2 12 2z"
      />
    </svg>
  )
}

function CheckItem({ label, ready }) {
  return (
    <li className={ready ? 'is-ready' : undefined}>
      <span className="editor-check" aria-hidden="true">
        {ready ? <Check strokeWidth={3} /> : null}
      </span>
      <span>{label}</span>
    </li>
  )
}

function sectionMeta(count, emptyLabel) {
  if (!count) return emptyLabel
  return count === 1 ? '1 agregada' : `${count} agregadas`
}

function KycAction({ status, ready, block = false }) {
  const variant = block ? 'primary' : 'secondary'
  if (status !== KYC_NONE || ready) {
    return (
      <Button variant={variant} block={block} to={kycEntryPath(status)}>
        {kycCtaLabel(status)}
      </Button>
    )
  }
  return (
    <Button variant={variant} block={block} disabled>
      Solicitar verificación
    </Button>
  )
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
  const [cvInputKey, setCvInputKey] = useState(0)
  const [cvError, setCvError] = useState('')
  const [cvUploading, setCvUploading] = useState(false)
  const [cvDrag, setCvDrag] = useState(false)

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

  async function uploadCv(file) {
    if (!file) return
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      setCvError('El archivo debe ser un PDF.')
      setCvInputKey((current) => current + 1)
      return
    }
    setCvUploading(true)
    setCvError('')
    try {
      const result = await uploadAspirantCv(file)
      setData((current) => ({
        ...current,
        profile: { ...current.profile, cv: result.cv },
        kycStatus: result.kycStatus || current.kycStatus,
      }))
      setCvInputKey((current) => current + 1)
    } catch (err) {
      setCvError(err.message || 'No se pudo adjuntar el PDF.')
      setCvInputKey((current) => current + 1)
    } finally {
      setCvUploading(false)
    }
  }

  const flags = data?.flags || {}
  const counts = data?.counts || {}
  const readyForKyc = Boolean(data?.readyForKyc)
  const pct = data?.completenessPct ?? 0
  const kycStatus = data?.kycStatus || KYC_NONE
  const isGraduate = data?.profile?.academicStatus === 'egresado'
  const portfolioSaved =
    form.portfolioUrl.trim() && form.portfolioUrl.trim() === (data?.profile?.portfolioUrl || '')

  return (
    <Shell wide nav={<KycBadge status={kycStatus} />}>
      <ProfileLoadState loading={loading} error={error}>
        <div className="editor">
          <div className="editor-bar">
            <div className="editor-bar__title">
              <Link className="editor-back" to="/inicio/aspirante">
                ← Volver al inicio
              </Link>
              <h1>Editar mi perfil</h1>
            </div>
            <div className="editor-bar__actions">
              <Button variant="secondary" to="/perfil/vista-previa">
                Vista previa
              </Button>
              <Button type="submit" form="perfil-editor" variant="primary" disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar cambios'}
              </Button>
              <KycAction status={kycStatus} ready={readyForKyc} />
            </div>
          </div>

          {kycStatus !== KYC_NONE ? (
            <p className="editor-note">
              Al guardar un cambio, se solicita otra vez la verificación y el perfil vuelve a revisión.
            </p>
          ) : null}
          <div className="editor-status" aria-live="polite">
            {saved ? <p className="hint">Cambios guardados.</p> : null}
            {errors.form ? <p className="field__error">{errors.form}</p> : null}
          </div>

          <div className="editor-layout">
            <form id="perfil-editor" className="editor-main" onSubmit={handleSave} noValidate>
              <section className="editor-card" aria-labelledby="editor-base">
                <h2 id="editor-base">Información profesional</h2>
                <div className="stack">
                  <Field label="Nombre completo" htmlFor="nombre" error={errors.fullName}>
                    <Input
                      id="nombre"
                      value={form.fullName}
                      maxLength={150}
                      onChange={(event) => update('fullName', event.target.value)}
                    />
                  </Field>
                  <Field
                    label="Resumen profesional"
                    htmlFor="resumen"
                    error={errors.headline}
                    action={
                      <span className="editor-count">
                        {form.headline.length} / {HEADLINE_MAX}
                      </span>
                    }
                  >
                    <Textarea
                      id="resumen"
                      maxLength={HEADLINE_MAX}
                      value={form.headline}
                      onChange={(event) => update('headline', event.target.value)}
                    />
                  </Field>
                  <div className="editor-grid-3">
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
                  </div>
                </div>
              </section>

              <section className="editor-card" aria-labelledby="editor-links">
                <h2 id="editor-links">Enlaces y portafolio</h2>
                <div className="stack">
                  <div className="editor-grid-3">
                    <Field label="LinkedIn" htmlFor="li" error={errors.linkedinUrl}>
                      <div className="input-icon">
                        <LinkedinIcon />
                        <Input
                          id="li"
                          placeholder="linkedin.com/in/tu-perfil"
                          value={form.linkedinUrl}
                          onChange={(event) => update('linkedinUrl', event.target.value)}
                        />
                      </div>
                    </Field>
                    <Field label="GitHub" htmlFor="gh" error={errors.githubUrl}>
                      <div className="input-icon">
                        <GithubIcon />
                        <Input
                          id="gh"
                          placeholder="github.com/usuario"
                          value={form.githubUrl}
                          onChange={(event) => update('githubUrl', event.target.value)}
                        />
                      </div>
                    </Field>
                    <Field
                      label="Portafolio"
                      htmlFor="pf"
                      error={errors.portfolioUrl}
                      hint="Enlace público. Al guardar, se muestra la página si el sitio lo permite."
                    >
                      <div className="input-icon">
                        <Globe aria-hidden="true" />
                        <Input
                          id="pf"
                          placeholder="tuportafolio.com"
                          value={form.portfolioUrl}
                          onChange={(event) => update('portfolioUrl', event.target.value)}
                        />
                      </div>
                    </Field>
                  </div>
                  {portfolioSaved ? (
                    <PortfolioFrame
                      url={data.profile.portfolioUrl}
                      frameable={Boolean(data.profile.portfolioFrameable)}
                    />
                  ) : null}
                </div>
              </section>

              {isGraduate ? (
                <section className="editor-card" aria-labelledby="editor-grad">
                  <h2 id="editor-grad">Trayectoria académica y laboral</h2>
                  <div className="stack">
                    <div className="editor-grid-3">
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
                    </div>
                    <Field label="Tecnologías" htmlFor="tecnologia" error={errors.technologies}>
                      <div className="editor-tech">
                        <Select
                          id="tecnologia"
                          value={draftTechnology}
                          onChange={(event) => setDraftTechnology(event.target.value)}
                        >
                          <option value="">Selecciona</option>
                          <CompetencyOptionGroups current={draftTechnology} />
                        </Select>
                        <Button type="button" variant="secondary" onClick={addTechnology}>
                          Agregar
                        </Button>
                      </div>
                    </Field>
                    {form.technologies.length > 0 ? (
                      <div className="chip-row">
                        {form.technologies.map((item) => (
                          <button
                            key={item}
                            type="button"
                            className="chip"
                            onClick={() => removeTechnology(item)}
                          >
                            {item}
                            <X aria-hidden="true" />
                            <span className="sr-only">Quitar {item}</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </section>
              ) : null}

              <section className="editor-card" aria-labelledby="editor-evidence">
                <h2 id="editor-evidence">Evidencias y secciones</h2>
                <div className="editor-sections">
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
                      <p className="section-link__title">Certificaciones</p>
                      <p className="section-link__meta">
                        {sectionMeta(counts.certifications, 'Pendiente')}
                      </p>
                    </div>
                    <span className="section-link__arrow">→</span>
                  </Link>
                </div>
              </section>
            </form>

            <aside className="editor-side">
              <section className="editor-card" aria-labelledby="editor-status">
                <h2 id="editor-status">Estado del perfil</h2>
                <div className="progress">
                  <div className="progress__meta">
                    <span>Completitud</span>
                    <strong>{pct}%</strong>
                  </div>
                  <div className="progress__track">
                    <div className="progress__fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <ul className="editor-checklist">
                  <CheckItem label="Datos base" ready={Boolean(data?.profile?.fullName)} />
                  <CheckItem label="Resumen" ready={flags.hasHeadline} />
                  <CheckItem label="Especialidad" ready={flags.hasSpecialty} />
                  <CheckItem label="Competencias (≥1)" ready={flags.hasCompetency} />
                  <CheckItem label="Disponibilidad" ready={flags.hasAvailability} />
                  <CheckItem label="Experiencia o certificación" ready={flags.hasEvidence} />
                </ul>
                <div style={{ marginTop: '1rem' }}>
                  <KycAction status={kycStatus} ready={readyForKyc} block />
                </div>
                {!readyForKyc && kycStatus === KYC_NONE ? (
                  <p className="hint" style={{ margin: '0.75rem 0 0' }}>
                    Completa el checklist para habilitar la solicitud de verificación.
                  </p>
                ) : null}
              </section>

              <section className="editor-card" aria-labelledby="editor-cv">
                <h2 id="editor-cv">Hoja de vida</h2>
                <p className="hint" style={{ marginTop: 0 }}>
                  PDF complementario. El reclutador lo descarga después de registrar interés.
                </p>
                <label
                  className={cvDrag ? 'cv-drop is-drag' : 'cv-drop'}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setCvDrag(true)
                  }}
                  onDragLeave={() => setCvDrag(false)}
                  onDrop={(event) => {
                    event.preventDefault()
                    setCvDrag(false)
                    uploadCv(event.dataTransfer.files?.[0])
                  }}
                >
                  <FileUp aria-hidden="true" />
                  <p className="cv-drop__lead">
                    {cvUploading ? 'Subiendo PDF…' : 'Arrastra tu HV en PDF o haz clic para subir'}
                  </p>
                  {data?.profile?.cv ? (
                    <p className="cv-drop__file">Archivo actual: {data.profile.cv.fileName}</p>
                  ) : (
                    <p className="cv-drop__hint">Todavía no hay un PDF.</p>
                  )}
                  <input
                    key={cvInputKey}
                    type="file"
                    accept="application/pdf,.pdf"
                    disabled={cvUploading}
                    onChange={(event) => uploadCv(event.target.files?.[0])}
                  />
                </label>
                {cvError ? <p className="field__error">{cvError}</p> : null}
                {data?.profile?.cv ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={cvUploading}
                    onClick={() => downloadAspirantCv().catch((err) => setCvError(err.message))}
                  >
                    Descargar PDF
                  </Button>
                ) : null}
              </section>
            </aside>
          </div>
        </div>
      </ProfileLoadState>
    </Shell>
  )
}
