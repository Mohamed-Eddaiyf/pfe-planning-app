import { downloadButton } from '../components.js'
import { escapeHtml } from '../helpers.js'

function exportCard(title, subtitle, actions) {
  return `
    <article class="card">
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(subtitle)}</p>
      <div class="toolbar">
        ${actions.map(([url, label]) => downloadButton(url, label)).join('')}
      </div>
    </article>
  `
}

export async function render(container) {
  container.innerHTML = `
    <section class="grid three">
      ${exportCard('Affectations encadrants', 'PDF ou Excel de la distribution des encadrants.', [
        ['/exports/affectations/pdf', 'PDF'],
        ['/exports/affectations/excel', 'Excel']
      ])}
      ${exportCard('Planning soutenances', 'Planning final avec salle, date, créneau et jury.', [
        ['/exports/planning/pdf', 'PDF'],
        ['/exports/planning/excel', 'Excel']
      ])}
      ${exportCard('PVs par encadrant', 'Un dossier par encadrant, avec les PVs individuels de ses étudiants.', [
        ['/exports/pvs/zip', 'ZIP PVs par encadrant']
      ])}
    </section>
  `
}
