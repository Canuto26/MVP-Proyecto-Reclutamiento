import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input } from '../../components/ui/Input.jsx'
import { confirmEmail, homePathForRole } from '../../lib/auth.js'

export function CheckEmailNotice({ email, confirmationCode }) {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Ingresa el código de seis dígitos.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const session = await confirmEmail(email, code.trim())
      navigate(homePathForRole(session.user.role))
    } catch (err) {
      setError(err.message || 'El código no es válido o expiró.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormPanel wide>
      <FormBrand />
      <h1 className="form-panel__title">Revisa tu correo</h1>
      <p className="form-panel__lead">
        Escribe el código de seis dígitos. La sesión empieza cuando coincida.
      </p>
      {confirmationCode ? (
        <p className="hint">
          En este equipo el código se muestra aquí porque el envío de correo todavía no está
          conectado: {confirmationCode}
        </p>
      ) : null}
      <form className="stack" onSubmit={handleSubmit} noValidate>
        <Field label="Código de confirmación" htmlFor="codigo" error={error}>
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
        <Button type="submit" variant="primary" block disabled={submitting}>
          {submitting ? 'Verificando…' : 'Verificar código'}
        </Button>
      </form>
      <div className="form-panel__footer">
        <p className="hint">
          <Link to="/login">Ir al inicio de sesión</Link>
        </p>
      </div>
    </FormPanel>
  )
}
