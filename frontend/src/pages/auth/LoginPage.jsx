import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input, PasswordInput } from '../../components/ui/Input.jsx'
import { homePathForRole, LOGIN_ERROR_GENERIC, loginAccount } from '../../lib/auth.js'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const notice = location.state?.notice || ''
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError(LOGIN_ERROR_GENERIC)
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const session = await loginAccount(email, password)
      navigate(homePathForRole(session.user.role))
    } catch (err) {
      if (err.code === 'EMAIL_NOT_CONFIRMED') {
        setError(err.message)
      } else if (err.status === 401 || err.code === 'INVALID_CREDENTIALS') {
        setError(LOGIN_ERROR_GENERIC)
      } else {
        setError('No se pudo iniciar sesión. ¿Está la API en marcha?')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="page page--center login-page">
      <div className="animate-in">
        <FormPanel>
          <div className="form-panel__top">
            <FormBrand />
            <Link className="form-panel__back" to="/">
              ← Volver al inicio
            </Link>
          </div>
          <h1 className="form-panel__title">Iniciar sesión</h1>
          <p className="form-panel__lead muted">Ingresa con el correo de tu cuenta.</p>
          {notice ? <p className="hint">{notice}</p> : null}
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <Field label="Correo electrónico" htmlFor="email">
              <Input
                id="email"
                type="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
              />
            </Field>
            <Field
              label="Contraseña"
              htmlFor="password"
              action={
                <Link className="field__action" to="/recuperar">
                  ¿Olvidaste tu contraseña?
                </Link>
              }
            >
              <PasswordInput
                id="password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
              />
            </Field>
            {error ? <p className="field__error">{error}</p> : null}
            <Button type="submit" variant="primary" block disabled={submitting}>
              {submitting ? 'Iniciando sesión…' : 'Iniciar sesión'}
            </Button>
          </form>
          <div className="form-panel__footer">
            <p className="hint">
              ¿No tienes cuenta? <Link to="/registro">Crear cuenta</Link>
            </p>
          </div>
        </FormPanel>
        <p className="login-page__mark">
          Universidad de Cundinamarca • Seccional Ubaté — Ingeniería de Sistemas
        </p>
      </div>
    </main>
  )
}
