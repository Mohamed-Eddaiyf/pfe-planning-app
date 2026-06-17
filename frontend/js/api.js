import { getMessage } from './helpers.js'

export function createApi(apiBase, pushToast) {
  const request = async (endpoint, options = {}) => {
    const config = { ...options }

    if (!(config.body instanceof FormData)) {
      config.headers = { 'Content-Type': 'application/json', ...(config.headers || {}) }
      if (config.body && typeof config.body !== 'string') config.body = JSON.stringify(config.body)
    }

    const response = await fetch(`${apiBase}${endpoint}`, config)
    const contentType = response.headers.get('content-type') || ''
    const data = contentType.includes('application/json') ? await response.json() : await response.text()

    if (!response.ok) {
      const message = data?.error ? `${data?.message || 'Erreur'} : ${data.error}` : (data?.message || `Erreur HTTP ${response.status}`)
      const error = new Error(message)
      error.status = response.status
      error.data = data
      throw error
    }

    return data
  }

  const filenameFromDisposition = (value, fallback = 'export') => {
    const match = String(value || '').match(/filename\*?=(?:UTF-8''|")?([^";]+)/i)
    if (!match) return fallback
    try {
      return decodeURIComponent(match[1].replace(/"/g, '').trim())
    } catch {
      return match[1].replace(/"/g, '').trim() || fallback
    }
  }

  const download = async (endpoint) => {
    try {
      const response = await fetch(`${apiBase}${endpoint}`)
      const contentType = response.headers.get('content-type') || ''

      if (!response.ok) {
        const data = contentType.includes('application/json') ? await response.json() : await response.text()
        const message = data?.message || data?.error || `Erreur HTTP ${response.status}`
        throw new Error(message)
      }

      const blob = await response.blob()
      if (!blob.size) throw new Error('Export vide : aucune donnee disponible pour ce fichier.')

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filenameFromDisposition(response.headers.get('content-disposition'), 'export')
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      pushToast('Export telecharge avec succes.', 'success')
    } catch (error) {
      pushToast(error.message, 'error')
    }
  }

  const confirmDelete = async (endpoint, message, onDone) => {
    if (!window.confirm(message)) return
    try {
      const result = await request(endpoint, { method: 'DELETE' })
      pushToast(getMessage(result, 'Suppression effectuée.'), 'success')
      onDone?.()
    } catch (error) {
      if (error.status === 409 && error.data?.canForceDelete) {
        const force = window.confirm(`${error.message}\n\nVoulez-vous forcer la suppression ? Cette action supprimera les soutenances liées et remettra les groupes concernés en attente d'encadrant.`)
        if (!force) {
          pushToast('Suppression annulée pour éviter de casser le planning.', 'error')
          return
        }

        try {
          const separator = endpoint.includes('?') ? '&' : '?'
          const forcedResult = await request(`${endpoint}${separator}force=true`, { method: 'DELETE' })
          pushToast(getMessage(forcedResult, 'Suppression forcée effectuée.'), 'success')
          onDone?.()
        } catch (forceError) {
          pushToast(forceError.message, 'error')
        }
        return
      }

      pushToast(error.message, 'error')
    }
  }

  return { request, download, confirmDelete }
}
