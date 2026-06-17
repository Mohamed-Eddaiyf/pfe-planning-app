import { badge, dataTable, deleteButton, errorHtml, loadingHtml } from '../components.js'
import { escapeHtml, getMessage, normalizeData } from '../helpers.js'

export async function render(container, { api, pushToast, refresh }) {
  container.innerHTML = loadingHtml()
  try {
    const rows = normalizeData(await api.request('/etudiants')) || []
    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div><h3>Liste des étudiants</h3><p>${rows.length} étudiant(s) trouvé(s).</p></div>
          <div class="toolbar">
            <button id="btn-cleanup-etudiants" class="btn small secondary" type="button">Nettoyer doublons</button>
            <button id="btn-reset-etudiants" class="btn small danger" type="button">Vider liste étudiants</button>
          </div>
        </div>
        ${dataTable({
          rows,
          columns: [
            { label: 'ID', key: 'id_etudiant' },
            { label: 'Code', key: 'code_etudiant' },
            { label: 'Nom', render: (r) => escapeHtml(`${r.prenom || ''} ${r.nom || ''}`.trim()) },
            { label: 'Email académique', key: 'email_academique' },
            { label: 'Filière', render: (r) => escapeHtml(r.code_filiere || r.id_filiere || '-') },
            { label: 'Statut', render: (r) => badge(r.statut || '-', r.statut === 'ACTIF' ? 'ok' : 'warn') }
          ],
          actions: (r) => deleteButton(`/etudiants/${r.id_etudiant}`, 'Supprimer cet étudiant ?')
        })}
      </section>
    `

    container.querySelector('#btn-cleanup-etudiants')?.addEventListener('click', async () => {
      if (!window.confirm('Nettoyer les doublons étudiants ? Les références seront regroupées vers un seul étudiant.')) return
      try {
        const result = await api.request('/etudiants/cleanup-doublons', { method: 'POST' })
        pushToast(getMessage(result, 'Nettoyage des doublons étudiants terminé.'), 'success')
        refresh()
      } catch (error) {
        pushToast(error.message, 'error')
      }
    })

    container.querySelector('#btn-reset-etudiants')?.addEventListener('click', async () => {
      const ok = window.confirm('Supprimer uniquement la base des étudiants ?\n\nCette action supprime aussi les groupes, infos PFE, affectations et soutenances liés aux étudiants, mais garde les professeurs, salles, filières et paramètres.')
      if (!ok) return

      const typed = window.prompt('Pour confirmer, écris exactement : ETUDIANTS')
      if (typed !== 'ETUDIANTS') {
        pushToast('Suppression annulée : confirmation incorrecte.', 'error')
        return
      }

      try {
        const result = await api.request('/etudiants/reset-all', { method: 'DELETE' })
        pushToast(getMessage(result, 'Liste des étudiants vidée.'), 'success')
        refresh()
      } catch (error) {
        pushToast(error.message, 'error')
      }
    })
  } catch (error) {
    container.innerHTML = errorHtml(error)
  }
}
