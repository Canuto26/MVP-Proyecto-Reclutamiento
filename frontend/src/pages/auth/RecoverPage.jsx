import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input } from '../../components/ui/Input.jsx'

const NEUTRAL_MESSAGE = 'Si el correo existe, recibirás instrucciones.'

export function RecoverPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    if (!email.trim()) {
      setError('Ingresa un correo electrónico.')
      return
    }
    setError('')
  }

  return (
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel>
          <p className="screen-tag">A4 · Recuperar</p>
          <FormBrand />
          <h1 className="form-panel__title">Recuperar acceso</h1>
          <p className="form-panel__lead muted">
            Te enviaremos instrucciones si el correo está registrado.
          </p>
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <Field label="Correo electrónico" htmlFor="email" error={error}>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
              />
            </Field>
            <Button type="submit" variant="primary" block>
              Enviar instrucciones
            </Button>
          </form>
          <div className="form-panel__footer">
            <p className="hint">
              <Link to="/login">Volver al login</Link>
            </p>
            <p className="hint" style={{ marginTop: 'var(--space-3)' }}>
              {NEUTRAL_MESSAGE}
            </p>
          </div>
        </FormPanel>
      </div>
    </main>
  )
}
