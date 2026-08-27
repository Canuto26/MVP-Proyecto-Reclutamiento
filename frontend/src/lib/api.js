import { getToken } from './session.js'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export async function api(path, options = {}) {
  const { headers: extraHeaders, ...rest } = options
  const headers = { ...(extraHeaders || {}) }

  if (rest.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }

  const token = getToken()
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers,
  })

  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    const error = new Error(data?.error?.message || 'Error de red')
    error.code = data?.error?.code
    error.status = response.status
    error.details = data?.error?.details || []
    throw error
  }

  return data
}
