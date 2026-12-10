import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Checkbox } from '../../components/ui/Checkbox.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, PasswordInput, Select } from '../../components/ui/Input.jsx'
import {
  PROGRAMAS,
  registerAccount,
  validateConsent,
  validatePasswords,
  validatePersonName,
} from '../../lib/auth.js'
import { PasswordGuide } from '../../components/auth/PasswordGuide.jsx'
import { CheckEmailNotice } from './CheckEmailNotice.jsx'
import { clearRegisterDraft, readRegisterDraft, saveRegisterDraft } from '../../lib/registerDraft.js'

const INITIAL = {
  fullName: '',
  email: '',
  password: '',
  confirm: '',
  academicStatus: '',
  program: '',
  consent: false,
}

export function RegisterAspirantePage() {
  const [form, setForm] = useState(() => {
    const draft = readRegisterDraft('/registro/aspirante')
    const program = PROGRAMAS.includes(draft?.program) ? draft.program : ''
    return draft ? { ...INITIAL, ...draft, program } : INITIAL
  })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [pendingConfirmation, setPendingConfirmation] = useState(null)
  const [guideOpen, setGuideOpen] = useState(false)

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const nextErrors = {}
    const nameError = validatePersonName(form.fullName, 'Ingresa tu nombre completo.')
    if (nameError) nextErrors.fullName = nameError
    if (!form.email.trim()) nextErrors.email = 'Ingresa un correo electrónico.'
    if (!form.academicStatus) nextErrors.academicStatus = 'Selecciona tu condición académica.'
    if (!PROGRAMAS.includes(form.program)) nextErrors.program = 'Selecciona el programa.'

    const passwordError = validatePasswords(form.password, form.confirm, {
      name: form.fullName,
      email: form.email,
    })
    if (passwordError) nextErrors.password = passwordError

    const consentError = validateConsent(form.consent)
    if (consentError) nextErrors.consent = consentError

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const created = await registerAccount({
        email: form.email.trim(),
        password: form.password,
        role: 'aspirante',
        consentAccepted: true,
        aspirante: {
          fullName: form.fullName.trim(),
          academicStatus: form.academicStatus,
          program: form.program,
        },
      })
      setPendingConfirmation({
        email: form.email.trim(),
        confirmationCode: created.confirmationCode || '',
      })
      clearRegisterDraft()
    } catch (error) {
      const nameDetail = error.details?.find((detail) => detail.field === 'aspirante.fullName')
      const passwordDetail = error.details?.find((detail) => detail.field === 'password')
      if (error.code === 'EMAIL_EXISTS') {
        setErrors({ email: error.message || 'Ya existe una cuenta con ese correo.' })
      } else if (nameDetail) {
        setErrors({ fullName: nameDetail.message })
      } else if (passwordDetail) {
        setErrors({ password: passwordDetail.message })
      } else {
        setErrors({ email: error.message || 'No se pudo crear la cuenta. Intenta de nuevo.' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (pendingConfirmation) {
    return (
      <main className="page page--center">
        <div className="animate-in">
          <CheckEmailNotice
            email={pendingConfirmation.email}
            confirmationCode={pendingConfirmation.confirmationCode}
          />
        </div>
      </main>
    )
  }

  return (
    <main className="page page--center register-page">
      <div className="animate-in">
        <FormPanel wide>
          <div className="form-panel__top">
            <Link className="form-panel__back" to="/registro">
              ← Cambiar rol
            </Link>
            <p className="form-panel__step">Paso 2 de 2 · Aspirante</p>
          </div>
          <FormBrand />
          <h1 className="form-panel__title">Crea tu cuenta</h1>
          <p className="form-panel__lead muted">
            Datos mínimos para empezar. El perfil profesional viene después.
          </p>
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <Field label="Nombre completo" htmlFor="nombre" error={errors.fullName}>
              <Input
                id="nombre"
                type="text"
                placeholder="Ej. Camila Andrea Rodríguez"
                value={form.fullName}
                maxLength={150}
                onChange={(event) => update('fullName', event.target.value)}
                autoComplete="name"
              />
            </Field>
            <Field label="Correo electrónico" htmlFor="email" error={errors.email}>
              <Input
                id="email"
                type="email"
                placeholder="nombre@ucundinamarca.edu.co"
                value={form.email}
                maxLength={150}
                onChange={(event) => update('email', event.target.value)}
                autoComplete="email"
              />
            </Field>
            <div
              className="stack"
              onFocus={() => setGuideOpen(true)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setGuideOpen(false)
              }}
            >
              <div className="field-grid field-grid--2">
                <Field label="Contraseña" htmlFor="pass" error={errors.password}>
                  <PasswordInput
                    id="pass"
                    placeholder="Mín. 8 caracteres"
                    maxLength={72}
                    value={form.password}
                    onChange={(event) => update('password', event.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Confirmar contraseña" htmlFor="pass2">
                  <PasswordInput
                    id="pass2"
                    maxLength={72}
                    value={form.confirm}
                    onChange={(event) => update('confirm', event.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
              </div>
              <PasswordGuide
                password={form.password}
                context={{ name: form.fullName, email: form.email }}
                details={guideOpen}
              />
            </div>
            <Field
              label="Condición académica"
              htmlFor="condicion"
              error={errors.academicStatus}
            >
              <Select
                id="condicion"
                value={form.academicStatus}
                onChange={(event) => update('academicStatus', event.target.value)}
              >
                <option value="">Selecciona</option>
                <option value="estudiante">Estudiante</option>
                <option value="egresado">Egresado</option>
              </Select>
            </Field>
            <Field label="Programa" htmlFor="programa" error={errors.program}>
              <Select
                id="programa"
                value={form.program}
                onChange={(event) => update('program', event.target.value)}
              >
                <option value="">Selecciona</option>
                {PROGRAMAS.map((program) => (
                  <option key={program} value={program}>
                    {program}
                  </option>
                ))}
              </Select>
            </Field>
            <Checkbox
              id="consent-aspirante"
              checked={form.consent}
              onChange={(event) => update('consent', event.target.checked)}
            >
              He leído y acepto el{' '}
              <Link
                to="/aviso"
                state={{ from: '/registro/aspirante' }}
                onClick={() => saveRegisterDraft('/registro/aspirante', form)}
              >
                aviso de privacidad
              </Link>{' '}
              y el tratamiento de mis datos personales.
            </Checkbox>
            {errors.consent ? <p className="field__error">{errors.consent}</p> : null}
            <Button type="submit" variant="primary" block disabled={submitting}>
              {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
            </Button>
          </form>
          <div className="form-panel__footer">
            <p className="hint">
              ¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link>
            </p>
          </div>
        </FormPanel>
      </div>
    </main>
  )
}
