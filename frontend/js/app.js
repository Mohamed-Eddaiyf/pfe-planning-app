import { createApi } from './api.js'
import { defaultApiBase, escapeHtml, pages, pageTitles } from './helpers.js'
import * as Dashboard from './pages/dashboard.js'
import * as Imports from './pages/imports.js'
import * as Etudiants from './pages/etudiants.js'
import * as Professeurs from './pages/professeurs.js'
import * as Salles from './pages/salles.js'
import * as Groupes from './pages/groupes.js'
import * as InfoPfe from './pages/info-pfe.js'
import * as Affectations from './pages/affectations.js'
import * as Soutenances from './pages/soutenances.js'
import * as Exports from './pages/exports.js'

const pageModules = {
  dashboard: Dashboard,
  imports: Imports,
  etudiants: Etudiants,
  professeurs: Professeurs,
  salles: Salles,
  groupes: Groupes,
  'info-pfe': InfoPfe,
  affectations: Affectations,
  soutenances: Soutenances,
  exports: Exports
}

const apiBase = localStorage.getItem('pfeApiBase') || defaultApiBase()
let reloadKey = 0
let toastTimer = null
let api = null
let currentPage = document.body.dataset.page || 'dashboard'

function pushToast(message, type = 'success') {
  const toast = document.querySelector('#toast')
  if (!toast) return

  toast.className = `toast ${type}`
  toast.textContent = message
  toast.hidden = false

  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.hidden = true
  }, 4500)
}

function renderNavigation() {
  const nav = document.querySelector('#nav')
  if (!nav) return

  nav.innerHTML = pages.map((item) => `
    <a class="nav-item ${item.key === currentPage ? 'active' : ''}" href="${escapeHtml(item.url)}">
      <span>${escapeHtml(item.icon)}</span> ${escapeHtml(item.label)}
    </a>
  `).join('')
}

async function renderCurrentPage() {
  const container = document.querySelector('#content')
  const title = document.querySelector('#page-title')
  const module = pageModules[currentPage] || pageModules.dashboard

  reloadKey += 1
  if (title) title.textContent = pageTitles[currentPage] || 'Dashboard'
  renderNavigation()

  await module.render(container, {
    api,
    pushToast,
    refresh: renderCurrentPage,
    reloadKey
  })
}

function registerGlobalActions() {
  document.addEventListener('click', async (event) => {
    const deleteButton = event.target.closest('[data-delete-endpoint]')
    if (deleteButton) {
      const endpoint = deleteButton.dataset.deleteEndpoint
      const message = deleteButton.dataset.deleteMessage || 'Supprimer cet élément ?'
      await api.confirmDelete(endpoint, message, renderCurrentPage)
      return
    }

    const downloadButton = event.target.closest('[data-download-endpoint]')
    if (downloadButton) {
      api.download(downloadButton.dataset.downloadEndpoint)
    }
  })
}

function boot() {
  api = createApi(apiBase, pushToast)
  registerGlobalActions()
  renderCurrentPage()
}

boot()
