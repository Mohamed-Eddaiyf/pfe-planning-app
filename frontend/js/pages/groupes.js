import { badge, dataTable, deleteButton, errorHtml, field, formCard, loadingHtml, selectInput } from '../components.js'
import { escapeHtml, getMessage, normalizeData, readForm } from '../helpers.js'

export async function render(container, { api, pushToast, refresh }) {
  container.innerHTML = loadingHtml()
  try {
    const [groupesR, etudiantsR] = await Promise.all([
      api.request('/groupes'),
      api.request('/groupes/etudiants-disponibles')
    ])

    const groupes = normalizeData(groupesR) || []
    const etudiants = normalizeData(etudiantsR) || []
    const options = etudiants.length
      ? etudiants.map((e) => ({ value: e.id_etudiant, label: `${e.code_etudiant || ''} - ${e.prenom || ''} ${e.nom || ''} (${e.code_filiere || e.id_filiere || '-'})` }))
      : [{ value: '', label: 'Aucun étudiant disponible' }]

    container.innerHTML = `
      <section class="grid two">
        ${formCard({
          title: 'Créer un binôme',
          subtitle: 'Choisis exactement deux étudiants disponibles.',
          formId: 'form-binome',
          buttonLabel: 'Créer binôme',
          className: 'two',
          children: `
            ${field('Étudiant 1', selectInput({ name: 'id_etudiant_1', options, required: true }))}
            ${field('Étudiant 2', selectInput({ name: 'id_etudiant_2', options, required: true }))}
          `
        })}
        <article class="card">
          <h3>Générer les monômes</h3>
          <p>Transforme automatiquement les étudiants encore disponibles en groupes individuels.</p>
          <button id="btn-monomes" class="btn warning" type="button">Générer monômes</button>
        </article>
      </section>

      <section class="card">
        <div class="card-header"><div><h3>Liste des groupes</h3><p>${groupes.length} groupe(s) créé(s).</p></div></div>
        ${dataTable({
          rows: groupes,
          columns: [
            { label: 'ID', key: 'id_groupe' },
            { label: 'Code', key: 'code_groupe' },
            { label: 'Taille', key: 'taille' },
            { label: 'Étudiants', render: (g) => escapeHtml((g.etudiants || []).map((e) => `${e.prenom || ''} ${e.nom || ''}`.trim()).join(' / ') || '-') },
            { label: 'Statut', render: (g) => badge(g.statut || '-', g.statut === 'AFFECTE' ? 'ok' : 'warn') }
          ],
          actions: (g) => deleteButton(`/groupes/${g.id_groupe}`, 'Supprimer ce groupe ?')
        })}
      </section>
    `

    container.querySelector('#form-binome')?.addEventListener('submit', async (event) => {
      event.preventDefault()
      await api.request('/groupes/binome', { method: 'POST', body: readForm(event.currentTarget) })
      pushToast('Binôme créé avec succès.', 'success')
      refresh()
    })

    container.querySelector('#btn-monomes')?.addEventListener('click', async () => {
      const result = await api.request('/groupes/generer-monomes', { method: 'POST' })
      pushToast(getMessage(result, 'Monômes générés avec succès.'), 'success')
      refresh()
    })
  } catch (error) {
    container.innerHTML = errorHtml(error)
  }
}
