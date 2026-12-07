import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input } from '../../components/ui/Input.jsx'
import { PasswordGuide, PasswordTip } from '../../components/auth/PasswordGuide.jsx'
import { FORGOT_MESSAGE, requestPasswordReset, resetPassword, validatePasswords } from '../../lib/auth.js'

export function RecoverPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [step, setStep] = useState('email')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleEmail(event) {
    event.preventDefault()
    if (!email.trim()) {
      setError('Ingresa un correo electrónico.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const data = await requestPasswordReset(email.trim())
      setResetCode(data.resetCode || '')
      setStep('code')
    } catch {
      setResetCode('')
      setStep('code')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleReset(event) {
    event.preventDefault()
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Ingresa el código de seis dígitos.')
      return
    }
    const passwordError = validatePasswords(password, confirm, { email })
    if (passwordError) {
      setError(passwordError)
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await resetPassword(email.trim(), code.trim(), password)
      navigate('/login', { state: { notice: 'Contraseña actualizada. Ingresa con la nueva clave.' } })
    } catch (err) {
      setError(err.message || 'El código no es válido o expiró.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel>
          <p className="screen-tag">A4 · Recuperar</p>
          <FormBrand />
          <h1 className="form-panel__title">Recuperar acceso</h1>
          {step === 'email' ? (
            <>
              <p className="form-panel__lead muted">
                Te enviaremos un código si el correo está registrado.
              </p>
              <form className="stack" onSubmit={handleEmail} noValidate>
                <Field label="Correo electrónico" htmlFor="email" error={error}>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                  />
                </Field>
                <Button type="submit" variant="primary" block disabled={submitting}>
                  {submitting ? 'Enviando…' : 'Enviar código'}
                </Button>
              </form>
            </>
          ) : (
            <>
              <p className="form-panel__lead muted">{FORGOT_MESSAGE}</p>
              {resetCode ? (
                <p className="hint">
                  En este equipo el código se muestra aquí porque el envío de correo no está
                  conectado: {resetCode}
                </p>
              ) : null}
              <form className="stack" onSubmit={handleReset} noValidate>
                <Field label="Código" htmlFor="codigo" error={error}>
                  <Input
                    id="codigo"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </Field>
                <Field label="Contraseña nueva" htmlFor="password">
                  <PasswordTip>
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      maxLength={72}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete="new-password"
                    />
                  </PasswordTip>
                </Field>
                <Field label="Confirmar contraseña" htmlFor="confirm">
                  <Input
                    id="confirm"
                    type="password"
                    value={confirm}
                    maxLength={72}
                    onChange={(event) => setConfirm(event.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
                <PasswordGuide password={password} context={{ email }} />
                <Button type="submit" variant="primary" block disabled={submitting}>
                  {submitting ? 'Guardando…' : 'Cambiar contraseña'}
                </Button>
              </form>
            </>
          )}
          <div className="form-panel__footer">
            <p className="hint">
              <Link to="/login">Volver al login</Link>
            </p>
          </div>
        </FormPanel>
      </div>
    </main>
  )
}
