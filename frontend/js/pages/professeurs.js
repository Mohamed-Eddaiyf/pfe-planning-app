import { badge, dataTable, deleteButton, errorHtml, loadingHtml } from '../components.js'
import { escapeHtml, getMessage, normalizeData } from '../helpers.js'

export async function render(container, { api, pushToast, refresh }) {
  container.innerHTML = loadingHtml()

  try {
    const rows = normalizeData(await api.request('/professeurs')) || []

    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div><h3>Liste des professeurs</h3><p>${rows.length} professeur(s) trouvé(s).</p></div>
          <div class="toolbar">
            <button id="btn-cleanup" class="btn small secondary" type="button">Nettoyer doublons</button>
            <button id="btn-reset-professeurs" class="btn small danger" type="button">Vider liste professeurs</button>
          </div>
        </div>
        ${dataTable({
          rows,
          columns: [
            { label: 'ID', key: 'id_professeur' },
            { label: 'Nom', render: (r) => escapeHtml(`${r.prenom || ''} ${r.nom || ''}`.trim()) },
            { label: 'Spécialité', key: 'specialite' },
            { label: 'Langue', render: (r) => badge(r.langue_code || '-', r.langue_code === 'EN' ? 'info' : 'ok') },
            { label: 'Statut', render: (r) => badge(r.statut || '-', r.statut === 'ACTIF' ? 'ok' : 'warn') }
          ],
          actions: (r) => deleteButton(`/professeurs/${r.id_professeur}`, 'Supprimer ce professeur ?')
        })}
      </section>
    `

    container.querySelector('#btn-cleanup')?.addEventListener('click', async () => {
      if (!window.confirm('Nettoyer les doublons professeurs ? Les références seront regroupées vers un seul professeur.')) return

      try {
        const result = await api.request('/professeurs/cleanup-doublons', { method: 'POST' })
        pushToast(getMessage(result, 'Nettoyage terminé.'), 'success')
        refresh()
      } catch (error) {
        pushToast(error.message, 'error')
      }
    })

    container.querySelector('#btn-reset-professeurs')?.addEventListener('click', async () => {
      const ok = window.confirm('Supprimer uniquement la liste des professeurs ?\n\nCette action supprime aussi les affectations et soutenances liées aux professeurs, mais garde les étudiants, groupes, salles et filières.')
      if (!ok) return

      const typed = window.prompt('Pour confirmer, écris exactement : PROFESSEURS')
      if (typed !== 'PROFESSEURS') {
        pushToast('Suppression annulée : confirmation incorrecte.', 'error')
        return
      }

      try {
        const result = await api.request('/professeurs/reset-all', { method: 'DELETE' })
        pushToast(getMessage(result, 'Liste des professeurs vidée.'), 'success')
        refresh()
      } catch (error) {
        pushToast(error.message, 'error')
      }
    })
  } catch (error) {
    container.innerHTML = errorHtml(error)
  }
}
