import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Textarea } from '../../components/ui/Input.jsx'
import { registerInterest } from '../../lib/dashboard.js'

export function CandidateInterestPage() {
  const { profileId } = useParams()
  const navigate = useNavigate()
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [contactEmail, setContactEmail] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const created = await registerInterest(profileId, note)
      setContactEmail(created.email || '')
      setDone(true)
    } catch (err) {
      setError(err.message || 'No se pudo registrar el interés.')
    } finally {
      setSaving(false)
    }
  }

  if (done) {
    return (
      <div className="modal-page">
        <div className="modal animate-in">
          <p className="screen-tag">D3 · Confirmación</p>
          <h1 className="modal__title">Interés registrado</h1>
          <p className="muted">
            Se guardó el evento para trazabilidad del piloto. Los indicadores ≤30 días / ≥12 meses
            no se muestran en la UI.
          </p>
          {contactEmail ? (
            <p className="hint">
              Contacto de este aspirante:{' '}
              <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
            </p>
          ) : null}
          <div className="toast">Interés registrado.</div>
          <div className="modal__actions">
            <Button variant="primary" to={`/candidatos/${profileId}`}>
              Volver a la ficha
            </Button>
            <Button variant="secondary" to="/candidatos">
              Ir al dashboard
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="modal-page">
      <div className="modal animate-in">
        <p className="screen-tag">D3 · Interés</p>
        <h1 className="modal__title">Registrar interés en este candidato</h1>
        <p className="modal__lead muted">
          Quedará trazabilidad para el piloto (fecha, reclutador, aspirante). La nota no es visible
          al aspirante en el MVP. Al confirmar verás el correo de este perfil; no se publica en el
          listado.
        </p>
        <form onSubmit={handleSubmit}>
          <Field label="Nota interna" htmlFor="nota" hint="Opcional">
            <Textarea
              id="nota"
              rows={4}
              maxLength={500}
              placeholder="Ej. Perfil alineado a práctica frontend…"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          {error ? <p className="field__error">{error}</p> : null}
          <div className="modal__actions">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Guardando…' : 'Confirmar'}
            </Button>
            <Button
              variant="secondary"
              type="button"
              onClick={() => navigate(`/candidatos/${profileId}`)}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
