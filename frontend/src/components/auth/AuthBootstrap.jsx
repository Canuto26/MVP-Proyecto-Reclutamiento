import { useEffect, useState } from 'react'
import { hydrateSession } from '../../lib/auth.js'

export function AuthBootstrap({ children }) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    hydrateSession().finally(() => {
      if (!cancelled) setReady(true)
    })

    return () => {
      cancelled = true
    }
  }, [])

  if (!ready) {
    return (
      <main className="page page--center">
        <p className="muted">Cargando…</p>
      </main>
    )
  }

  return children
}
