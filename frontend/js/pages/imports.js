import { importCard } from '../components.js'
import { getImportSummary, getMessage } from '../helpers.js'

function makeFormData(form) {
  const fd = new FormData()
  fd.append('file', form.file.files[0])
  return fd
}

function workbookSummary(response, fallbackMessage) {
  const totals = response?.data?.totals
  if (!totals) return getImportSummary(response, fallbackMessage)

  return `${getMessage(response, fallbackMessage)} (${totals.etudiants || 0} etudiant(s), ${totals.professeurs || 0} professeur(s), ${totals.salles || 0} salle(s), ${totals.filieres || 0} filiere(s))`
}

async function runImport(api, pushToast, refresh, endpoint, formData, fallbackMessage) {
  try {
    const response = await api.request(endpoint, { method: 'POST', body: formData })
    pushToast(workbookSummary(response, fallbackMessage), 'success')
    refresh?.()
  } catch (error) {
    pushToast(error.message, 'error')
    refresh?.()
  }
}

function pageHtml() {
  return `
    <section class="import-page">
      <section class="card import-guide">
        <div>
          <span class="section-kicker">Import des donnees</span>
          <h3>Workbook Excel unique</h3>
          <p>Importe un seul fichier contenant des feuilles nommees etudiants, professeurs, salles, filieres, groupes ou info-pfe. L'ordre des feuilles n'a pas d'importance.</p>
        </div>
        <div class="import-steps">
          <div class="import-step"><strong>1</strong><span>Nommer les feuilles</span></div>
          <div class="import-step"><strong>2</strong><span>Importer workbook</span></div>
          <div class="import-step"><strong>3</strong><span>Generer groupes</span></div>
          <div class="import-step"><strong>4</strong><span>Planifier</span></div>
        </div>
        <div class="toolbar danger-zone">
          <button id="btn-reset-db" class="btn small danger" type="button">Vider les donnees</button>
        </div>
      </section>

      <section class="import-grid">
        ${importCard({ title: 'Preview workbook', subtitle: "Controle les feuilles reconnues avant l'import.", formId: 'form-preview', button: 'Preview' })}

        ${importCard({ title: 'Importer workbook global', subtitle: 'Remplace les donnees courantes par le fichier Excel multi-feuilles.', formId: 'form-workbook', button: 'Importer workbook', featured: true, children: `
          <div class="mini-help full">Feuilles reconnues : etudiants, professeurs, salles, filieres, groupes, info-pfe, parametres.</div>
        ` })}
      </section>
    </section>
  `
}

export async function render(container, context) {
  const { api, pushToast, refresh } = context
  container.innerHTML = pageHtml()

  container.querySelector('#form-preview')?.addEventListener('submit', (event) => {
    event.preventDefault()
    runImport(api, pushToast, refresh, '/import/preview', makeFormData(event.currentTarget), 'Preview genere avec succes.')
  })

  container.querySelector('#form-workbook')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const ok = window.confirm('Cet import remplace les donnees courantes par le workbook Excel et remet a zero les groupes, affectations, soutenances et exports generes. Continuer ?')
    if (!ok) return
    runImport(api, pushToast, refresh, '/import/workbook', makeFormData(event.currentTarget), 'Workbook importe avec succes.')
  })

  container.querySelector('#btn-reset-db')?.addEventListener('click', async () => {
    const firstConfirm = window.confirm('Attention : cette action va vider les donnees locales du projet : etudiants, professeurs, salles, filieres, groupes, affectations, infos PFE, creneaux et soutenances. Continuer ?')
    if (!firstConfirm) return

    const typed = window.prompt('Pour confirmer la reinitialisation, ecris exactement : SUPPRIMER')
    if (typed !== 'SUPPRIMER') {
      pushToast('Reinitialisation annulee : confirmation incorrecte.', 'error')
      return
    }

    try {
      const result = await api.request('/database/reset', { method: 'DELETE' })
      pushToast(getMessage(result, 'Donnees reinitialisees.'), 'success')
      refresh?.()
    } catch (error) {
      pushToast(error.message, 'error')
    }
  })
}
