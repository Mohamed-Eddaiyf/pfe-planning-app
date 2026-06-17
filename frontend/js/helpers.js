export const pages = [
  { key: 'dashboard', label: 'Accueil', url: '/', icon: '' },
  { key: 'imports', label: 'Import', url: '/pages/imports.html', icon: '' },
  { key: 'etudiants', label: 'Étudiants', url: '/pages/etudiants.html', icon: '' },
  { key: 'professeurs', label: 'Professeurs', url: '/pages/professeurs.html', icon: '' },
  { key: 'salles', label: 'Salles', url: '/pages/salles.html', icon: '' },
  { key: 'groupes', label: 'Groupes', url: '/pages/groupes.html', icon: '' },
  { key: 'info-pfe', label: 'Infos PFE', url: '/pages/info-pfe.html', icon: '' },
  { key: 'affectations', label: 'Encadrement', url: '/pages/affectations.html', icon: '' },
  { key: 'soutenances', label: 'Planning', url: '/pages/soutenances.html', icon: '' },
  { key: 'exports', label: 'Exports', url: '/pages/exports.html', icon: '' }
]

export const pageTitles = {
  dashboard: 'Accueil',
  imports: 'Import des données',
  etudiants: 'Étudiants',
  professeurs: 'Professeurs',
  salles: 'Salles',
  groupes: 'Groupes PFE',
  'info-pfe': 'Informations PFE',
  affectations: 'Affectation des encadrants',
  soutenances: 'Planning des soutenances',
  exports: 'Exports'
}

export function defaultApiBase() {
  if (window.location.protocol.startsWith('http') && window.location.port === '5000') return '/api'
  return 'http://localhost:5000/api'
}

export function normalizeData(response) {
  if (Array.isArray(response)) return response
  if (!response || typeof response !== 'object') return response
  return response.data ?? response.affectations ?? response
}

export function getMessage(response, fallback = 'Opération terminée avec succès.') {
  return response?.message || fallback
}

export function getImportSummary(response, fallback = 'Import terminé avec succès.') {
  const message = getMessage(response, fallback)
  const total = response?.total ?? response?.count ?? response?.inserted ?? response?.created ?? response?.data?.length
  if (Number.isFinite(Number(total))) return `${message} (${total} élément(s) traité(s).)`
  return message
}

export function safeCount(value) {
  const n = Number(value || 0)
  return Number.isFinite(n) ? n : 0
}

export function readForm(form) {
  const values = Object.fromEntries(new FormData(form).entries())
  Object.keys(values).forEach((key) => {
    if (values[key] === '') values[key] = null
  })
  return values
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}
