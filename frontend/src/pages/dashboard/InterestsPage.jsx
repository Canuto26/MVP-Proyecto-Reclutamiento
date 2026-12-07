import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { KycBadge } from '../../components/kyc/KycBadge.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { cancelInterest, listInterests } from '../../lib/dashboard.js'
import { logoutAccount } from '../../lib/auth.js'
import { formatKycWhen } from '../../lib/kycLabels.js'

export function InterestsPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cancellingId, setCancellingId] = useState('')

  useEffect(() => {
    let cancelled = false
    listInterests()
      .then((payload) => {
        if (cancelled) return
        setItems(payload.items || [])
        setError('')
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la lista de intereses.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleCancel(item) {
    setCancellingId(item.candidate.id)
    setError('')
    try {
      await cancelInterest(item.candidate.id)
      setItems((current) => current.filter((entry) => entry.candidate.id !== item.candidate.id))
    } catch (err) {
      setError(err.message || 'No se pudo cancelar el interés.')
    } finally {
      setCancellingId('')
    }
  }

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  return (
    <Shell
      wide
      nav={
        <>
          <Badge>Reclutador</Badge>
          <Button variant="ghost" to="/candidatos">
            Candidatos
          </Button>
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <div className="dashboard-layout">
        <div className="dashboard-layout__head">
          <div>
            <p className="screen-tag">H-01 · Intereses</p>
            <h1 style={{ marginBottom: '0.25rem' }}>Mis intereses</h1>
            <p className="dashboard-layout__count">
              {items.length} registro{items.length === 1 ? '' : 's'}. El aspirante ve la empresa y
              el mensaje.
            </p>
          </div>
          <Button variant="secondary" to="/candidatos">
            Explorar candidatos
          </Button>
        </div>

        {loading ? <p className="muted">Cargando…</p> : null}
        {error ? <p className="field__error">{error}</p> : null}

        {!loading && !error && items.length === 0 ? (
          <div className="empty-state">
            <h2 className="empty-state__title">Sin intereses aún</h2>
            <p className="empty-state__text">
              Cuando registres interés en una ficha, el evento quedará aquí para el piloto.
            </p>
          </div>
        ) : null}

        {!loading && items.length > 0 ? (
          <section className="candidate-list" aria-label="Intereses">
            {items.map((item) => (
              <article className="candidate" key={item.id}>
                <div className="candidate__top">
                  <div>
                    <h2 className="candidate__name">{item.candidate.fullName}</h2>
                    <p className="candidate__headline">
                      {item.candidate.headline || 'Sin resumen aún.'}
                    </p>
                    <p className="candidate__meta">{formatKycWhen(item.createdAt)}</p>
                  </div>
                  <KycBadge status={item.candidate.kycStatus} />
                </div>
                {item.note ? <p className="hint">{item.note}</p> : <p className="hint">Sin mensaje</p>}
                {item.candidate.email ? (
                  <p className="hint">
                    <a href={`mailto:${item.candidate.email}`}>{item.candidate.email}</a>
                  </p>
                ) : null}
                <div className="candidate__actions">
                  <Button variant="primary" to={`/candidatos/${item.candidate.id}`}>
                    Ver ficha
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={cancellingId === item.candidate.id}
                    onClick={() => handleCancel(item)}
                  >
                    {cancellingId === item.candidate.id ? 'Cancelando…' : 'Cancelar interés'}
                  </Button>
                </div>
              </article>
            ))}
          </section>
        ) : null}
      </div>
    </Shell>
  )
}
