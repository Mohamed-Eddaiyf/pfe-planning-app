import { badge, dataTable, deleteButton, errorHtml, field, formCard, loadingHtml, selectInput, textInput } from '../components.js'
import { normalizeData, readForm } from '../helpers.js'

export async function render(container, { api, pushToast, refresh }) {
  container.innerHTML = loadingHtml()
  try {
    const rows = normalizeData(await api.request('/salles')) || []
    container.innerHTML = `
      ${formCard({
        title: 'Ajouter une salle',
        subtitle: 'Les salles disponibles seront utilisées par la génération du planning.',
        formId: 'form-salle',
        buttonLabel: 'Ajouter',
        className: 'three',
        children: `
          ${field('Nom', textInput({ name: 'nom', placeholder: 'Salle 1', required: true }))}
          ${field('Capacité', textInput({ name: 'capacite', type: 'number', placeholder: '30', required: true }))}
          ${field('Statut', selectInput({ name: 'statut', options: [{ value: 'DISPONIBLE', label: 'DISPONIBLE' }, { value: 'INDISPONIBLE', label: 'INDISPONIBLE' }] }))}
        `
      })}

      <section class="card">
        <div class="card-header"><div><h3>Liste des salles</h3><p>${rows.length} salle(s) trouvée(s).</p></div></div>
        ${dataTable({
          rows,
          columns: [
            { label: 'ID', key: 'id_salle' },
            { label: 'Nom', key: 'nom' },
            { label: 'Capacité', key: 'capacite' },
            { label: 'Statut', render: (r) => badge(r.statut || '-', r.statut === 'DISPONIBLE' ? 'ok' : 'warn') }
          ],
          actions: (r) => deleteButton(`/salles/${r.id_salle}`, 'Supprimer cette salle ?')
        })}
      </section>
    `

    container.querySelector('#form-salle')?.addEventListener('submit', async (event) => {
      event.preventDefault()
      await api.request('/salles', { method: 'POST', body: readForm(event.currentTarget) })
      pushToast('Salle ajoutée avec succès.', 'success')
      refresh()
    })
  } catch (error) {
    container.innerHTML = errorHtml(error)
  }
}
