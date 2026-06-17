import { badge, dataTable, deleteButton, errorHtml, field, loadingHtml } from '../components.js'
import { escapeHtml, getImportSummary, normalizeData } from '../helpers.js'

let importMessage = null

function alertHtml() {
  if (!importMessage) return ''
  return `
    <section class="operation-alert ${importMessage.type}">
      <strong>${importMessage.type === 'success' ? 'Import réussi' : "Erreur d'import"}</strong>
      <span>${escapeHtml(importMessage.message)}</span>
    </section>
  `
}

export async function render(container, { api, pushToast, refresh }) {
  container.innerHTML = loadingHtml()
  try {
    const infos = normalizeData(await api.request('/info-pfe')) || []
    container.innerHTML = `
      <section class="card import-card">
        <div class="card-header">
          <div>
            <h3>Importer infos PFE</h3>
            <p>Importe les sujets, langues et descriptions depuis un fichier Excel ou CSV.</p>
            <p class="muted">Colonnes acceptées : code_groupe, nom/prénom étudiant, sujet/titre, langue, description.</p>
          </div>
        </div>
        <form id="form-info-pfe" class="upload-form">
          <label class="replace-option">
            <input type="checkbox" name="replace" />
            <span>
              <strong>Remplacer les infos PFE actuelles</strong>
              <small>Supprime les anciennes infos PFE et les soutenances déjà générées.</small>
            </span>
          </label>
          ${field('Fichier Excel/CSV', '<input name="file" type="file" accept=".xlsx,.xls,.csv" required />', true)}
          <button class="btn success full-button" type="submit">Importer infos PFE</button>
        </form>
      </section>

      <div id="info-import-alert">${alertHtml()}</div>

      <section class="card">
        <div class="card-header"><div><h3>Infos PFE saisies</h3><p>${infos.length} sujet(s) trouvé(s).</p></div></div>
        ${dataTable({
          rows: infos,
          columns: [
            { label: 'ID', key: 'id_info_pfe' },
            { label: 'Groupe', key: 'code_groupe' },
            { label: 'Langue', render: (r) => badge(r.langue_code || '-', r.langue_code === 'EN' ? 'info' : 'ok') },
            { label: 'Intitulé', key: 'intitule_rapport' },
            { label: 'Statut', render: (r) => badge(r.statut || '-', 'ok') }
          ],
          actions: (r) => deleteButton(`/info-pfe/${r.id_info_pfe}`, 'Supprimer cette information PFE ?')
        })}
      </section>
    `

    container.querySelector('#form-info-pfe')?.addEventListener('submit', async (event) => {
      event.preventDefault()
      const form = event.currentTarget
      const replace = form.replace.checked
      if (replace) {
        const ok = window.confirm('Attention : cette option remplace les infos PFE actuelles et supprime les soutenances déjà générées. Continuer ?')
        if (!ok) return
      }

      const fd = new FormData()
      fd.append('file', form.file.files[0])

      try {
        const result = await api.request(replace ? '/import/info-pfe?replace=true' : '/import/info-pfe', { method: 'POST', body: fd })
        const message = getImportSummary(result, 'Infos PFE importées avec succès.')
        importMessage = { type: 'success', message }
        pushToast(message, 'success')
        form.reset()
        refresh()
      } catch (error) {
        importMessage = { type: 'error', message: error.message }
        pushToast(error.message, 'error')
        refresh()
      }
    })
  } catch (error) {
    container.innerHTML = errorHtml(error)
  }
}
