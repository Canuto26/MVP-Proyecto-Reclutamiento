import { useEffect, useState } from 'react'
import { getOwnKyc } from '../lib/kyc.js'

export function useKyc() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function reload() {
    const payload = await getOwnKyc()
    setData(payload)
    setError('')
    return payload
  }

  useEffect(() => {
    let cancelled = false
    getOwnKyc()
      .then((payload) => {
        if (!cancelled) setData(payload)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la verificación.')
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
