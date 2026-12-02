import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { FormBrand, FormPanel } from '../../components/layout/FormPanel.jsx'
import { confirmEmail, homePathForRole } from '../../lib/auth.js'

export function ConfirmEmailPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') || ''
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) {
      setError('El enlace de confirmación no es válido o expiró.')
      return
    }

    let active = true
    confirmEmail(token)
      .then((session) => {
        if (active) navigate(homePathForRole(session.user.role))
      })
      .catch(() => {
        if (active) setError('El enlace de confirmación no es válido o expiró.')
      })

    return () => {
      active = false
    }
  }, [token, navigate])

  return (
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel>
          <FormBrand />
          <h1 className="form-panel__title">
            {error ? 'Enlace no disponible' : 'Confirmando correo'}
          </h1>
          <p className="form-panel__lead muted">
            {error || 'Estamos abriendo tu sesión.'}
          </p>
          {error ? (
            <div className="form-panel__footer">
              <p className="hint">
                <Link to="/registro">Volver al registro</Link>
              </p>
            </div>
          ) : null}
        </FormPanel>
      </div>
    </main>
  )
}
