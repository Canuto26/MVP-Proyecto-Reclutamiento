import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Checkbox } from '../../components/ui/Checkbox.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, PasswordInput } from '../../components/ui/Input.jsx'
import { registerAccount, validateConsent, validatePasswords, validatePersonName } from '../../lib/auth.js'
import { PasswordGuide } from '../../components/auth/PasswordGuide.jsx'
import { CheckEmailNotice } from './CheckEmailNotice.jsx'
import { clearRegisterDraft, readRegisterDraft, saveRegisterDraft } from '../../lib/registerDraft.js'

const INITIAL = {
  contactName: '',
  companyName: '',
  email: '',
  contactRole: '',
  password: '',
  confirm: '',
  consent: false,
}

export function RegisterReclutadorPage() {
  const [form, setForm] = useState(() => {
    const draft = readRegisterDraft('/registro/reclutador')
    return draft ? { ...INITIAL, ...draft } : INITIAL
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
    const nameError = validatePersonName(form.contactName, 'Ingresa el nombre del contacto.')
    if (nameError) nextErrors.contactName = nameError
    if (!form.companyName.trim()) nextErrors.companyName = 'Ingresa el nombre de la empresa.'
    if (!form.email.trim()) nextErrors.email = 'Ingresa un correo electrónico.'

    const passwordError = validatePasswords(form.password, form.confirm, {
      name: form.contactName,
      email: form.email,
      company: form.companyName,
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
        role: 'reclutador',
        consentAccepted: true,
        reclutador: {
          contactName: form.contactName.trim(),
          companyName: form.companyName.trim(),
          contactRole: form.contactRole.trim() || undefined,
        },
      })
      setPendingConfirmation({
        email: form.email.trim(),
        confirmationCode: created.confirmationCode || '',
      })
      clearRegisterDraft()
    } catch (error) {
      const nameDetail = error.details?.find((detail) => detail.field === 'reclutador.contactName')
      const passwordDetail = error.details?.find((detail) => detail.field === 'password')
      if (error.code === 'EMAIL_EXISTS') {
        setErrors({ email: error.message || 'Ya existe una cuenta con ese correo.' })
      } else if (nameDetail) {
        setErrors({ contactName: nameDetail.message })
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
            <p className="form-panel__step">Paso 2 de 2 · Reclutador</p>
          </div>
          <FormBrand />
          <h1 className="form-panel__title">Cuenta para reclutadores</h1>
          <p className="form-panel__lead muted">Auth mínima: solo lo esencial para operar.</p>
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <Field label="Nombre del contacto" htmlFor="contacto" error={errors.contactName}>
              <Input
                id="contacto"
                type="text"
                value={form.contactName}
                maxLength={150}
                onChange={(event) => update('contactName', event.target.value)}
                autoComplete="name"
              />
            </Field>
            <Field
              label="Nombre de empresa / iniciativa"
              htmlFor="empresa"
              error={errors.companyName}
            >
              <Input
                id="empresa"
                type="text"
                placeholder="Startup, microempresa…"
                value={form.companyName}
                maxLength={200}
                onChange={(event) => update('companyName', event.target.value)}
              />
            </Field>
            <Field label="Correo electrónico" htmlFor="email" error={errors.email}>
              <Input
                id="email"
                type="email"
                value={form.email}
                maxLength={150}
                onChange={(event) => update('email', event.target.value)}
                autoComplete="email"
              />
            </Field>
            <Field
              label={
                <>
                  Cargo <span className="muted">(opcional)</span>
                </>
              }
              htmlFor="cargo"
            >
              <Input
                id="cargo"
                type="text"
                value={form.contactRole}
                maxLength={120}
                onChange={(event) => update('contactRole', event.target.value)}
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
                context={{ name: form.contactName, email: form.email, company: form.companyName }}
                details={guideOpen}
              />
            </div>
            <Checkbox
              id="consent-reclutador"
              checked={form.consent}
              onChange={(event) => update('consent', event.target.checked)}
            >
              He leído y acepto el{' '}
              <Link
                to="/aviso"
                state={{ from: '/registro/reclutador' }}
                onClick={() => saveRegisterDraft('/registro/reclutador', form)}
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
