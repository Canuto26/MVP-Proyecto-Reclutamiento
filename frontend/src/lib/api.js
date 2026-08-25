const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export async function api(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const error = new Error(data?.error?.message || 'Error de red')
    error.code = data?.error?.code
    error.status = response.status
    throw error
  }

  return data
}
