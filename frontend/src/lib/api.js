import { getToken } from './session.js'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export async function api(path, options = {}) {
  const { headers: extraHeaders, ...rest } = options
  const headers = { ...(extraHeaders || {}) }

  if (rest.body && !(typeof FormData !== 'undefined' && rest.body instanceof FormData) && !headers['Content-Type']) {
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

export async function downloadFile(path, fallbackName) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${API_URL}${path}`, { headers })
  if (!response.ok) {
    const text = await response.text()
    let data = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }
    const error = new Error(data?.error?.message || 'No se pudo descargar el archivo.')
    error.code = data?.error?.code
    error.status = response.status
    throw error
  }

  const blob = await response.blob()
  const match = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') || '')
  const name = match?.[1] || fallbackName
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
