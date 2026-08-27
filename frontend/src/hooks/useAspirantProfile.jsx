import { useEffect, useState } from 'react'
import { getAspirantProfile } from '../lib/profile.js'

export function useAspirantProfile() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function reload() {
    const payload = await getAspirantProfile()
    setData(payload)
    setError('')
    return payload
  }

  useEffect(() => {
    let cancelled = false
    getAspirantProfile()
      .then((payload) => {
        if (!cancelled) setData(payload)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar el perfil.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { data, setData, loading, error, reload }
}

export function ProfileLoadState({ loading, error, children }) {
  if (loading) return <p className="muted">Cargando…</p>
  if (error) return <p className="field__error">{error}</p>
  return children
}
