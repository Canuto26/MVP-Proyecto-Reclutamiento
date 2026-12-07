import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Checkbox } from '../../components/ui/Checkbox.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, Select } from '../../components/ui/Input.jsx'
import {
  PROGRAMA_FIJO,
  registerAccount,
  validateConsent,
  validatePasswords,
  validatePersonName,
} from '../../lib/auth.js'
import { PasswordGuide, PasswordTip } from '../../components/auth/PasswordGuide.jsx'
import { CheckEmailNotice } from './CheckEmailNotice.jsx'
import { clearRegisterDraft, readRegisterDraft, saveRegisterDraft } from '../../lib/registerDraft.js'

const INITIAL = {
  fullName: '',
  email: '',
  password: '',
  confirm: '',
  academicStatus: '',
  program: PROGRAMA_FIJO,
  consent: false,
}

export function RegisterAspirantePage() {
  const [form, setForm] = useState(() => {
    const draft = readRegisterDraft('/registro/aspirante')
    return draft ? { ...INITIAL, ...draft, program: PROGRAMA_FIJO } : INITIAL
  })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [pendingConfirmation, setPendingConfirmation] = useState(null)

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
        setErrors({ email: 'Ya existe una cuenta con ese correo.' })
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
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel wide>
          <p className="screen-tag">A3a · Registro aspirante</p>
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
                placeholder="William Steven Villamil"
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
                placeholder="tu@correo.com"
                value={form.email}
                maxLength={150}
                onChange={(event) => update('email', event.target.value)}
                autoComplete="email"
              />
            </Field>
            <div className="field-grid field-grid--2">
              <Field label="Contraseña" htmlFor="pass" error={errors.password}>
                <PasswordTip role="aspirante">
                  <Input
                    id="pass"
                    type="password"
                    placeholder="Mín. 8 caracteres"
                    maxLength={72}
                    value={form.password}
                    onChange={(event) => update('password', event.target.value)}
                    autoComplete="new-password"
                  />
                </PasswordTip>
              </Field>
              <Field label="Confirmar contraseña" htmlFor="pass2">
                <Input
                  id="pass2"
                  type="password"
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
            />
            <div className="field-grid field-grid--2">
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
              <Field label="Programa" htmlFor="programa">
                <Input id="programa" type="text" value={form.program} readOnly />
              </Field>
            </div>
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
              y el tratamiento de
              datos del piloto. El correo de cuenta podrá mostrarse a un reclutador solo si registra
              interés; no se lista en el explorador de candidatos.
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
