import { badge, dataTable, errorHtml, loadingHtml, statCard } from '../components.js'
import { escapeHtml, getMessage, normalizeData } from '../helpers.js'

function groupAffectationsByEncadrant(rows) {
  const groups = new Map()

  rows.forEach((row) => {
    const id = row.id_encadrant || 'sans-id'
    const name = `${row.prenom_encadrant || ''} ${row.nom_encadrant || ''}`.trim() || `Professeur #${id}`

    if (!groups.has(id)) {
      groups.set(id, { id_encadrant: id, encadrant: name, nombre_groupes: 0, nombre_etudiants: 0, groupes: [] })
    }

    const encadrant = groups.get(id)
    encadrant.nombre_groupes += 1
    encadrant.nombre_etudiants += Number(row.taille || 0)
    encadrant.groupes.push(row)
  })

  return [...groups.values()].sort((a, b) => {
    if (b.nombre_groupes !== a.nombre_groupes) return b.nombre_groupes - a.nombre_groupes
    if (b.nombre_etudiants !== a.nombre_etudiants) return b.nombre_etudiants - a.nombre_etudiants
    return a.encadrant.localeCompare(b.encadrant)
  })
}

function fairnessType(value, average) {
  if (!average) return 'info'
  const difference = Math.abs(value - average)
  if (difference <= 1) return 'ok'
  if (difference <= 2) return 'warn'
  return 'err'
}

function fairnessText(value, average) {
  if (!average) return 'À vérifier'
  const difference = Math.abs(value - average)
  if (difference <= 1) return 'Équilibré'
  if (difference <= 2) return 'Acceptable'
  return 'Déséquilibré'
}

function encadrantCard(item, averageGroups) {
  return `
    <article class="encadrant-card">
      <div class="encadrant-card-head">
        <div><h4>${escapeHtml(item.encadrant)}</h4><p>${item.nombre_groupes} groupe(s) encadré(s) · ${item.nombre_etudiants} étudiant(s)</p></div>
        ${badge(fairnessText(item.nombre_groupes, averageGroups), fairnessType(item.nombre_groupes, averageGroups))}
      </div>
      <div class="encadrant-metrics"><span><strong>${item.nombre_groupes}</strong> groupes</span><span><strong>${item.nombre_etudiants}</strong> étudiants</span></div>
      <div class="mini-table-wrap">
        <table class="mini-table">
          <thead><tr><th>Groupe</th><th>Taille</th><th>Statut</th></tr></thead>
          <tbody>
            ${item.groupes.map((g) => `
              <tr>
                <td>${escapeHtml(g.code_groupe)}</td>
                <td>${escapeHtml(g.taille)}</td>
                <td>${badge(g.statut || '-', 'ok')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </article>
  `
}

export async function render(container, { api, pushToast, refresh }) {
  container.innerHTML = loadingHtml()
  try {
    const rows = normalizeData(await api.request('/affectation-encadrement')) || []
    const grouped = groupAffectationsByEncadrant(rows)
    const totalGroupes = rows.length
    const totalEtudiants = rows.reduce((sum, r) => sum + Number(r.taille || 0), 0)
    const averageGroups = grouped.length ? totalGroupes / grouped.length : 0
    const averageStudents = grouped.length ? totalEtudiants / grouped.length : 0
    const maxGroups = grouped.length ? Math.max(...grouped.map((g) => g.nombre_groupes)) : 0
    const minGroups = grouped.length ? Math.min(...grouped.map((g) => g.nombre_groupes)) : 0

    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div><h3>Affectation automatique des encadrants</h3><p>Vue groupée par encadrant pour contrôler rapidement la répartition des groupes.</p></div>
          <button id="btn-generer-affectations" class="btn primary" type="button">Générer affectations</button>
        </div>
        <div class="grid four affectation-summary">
          ${statCard('Groupes affectés', totalGroupes, '👥')}
          ${statCard('Encadrants utilisés', grouped.length, '👨‍🏫')}
          <article class="card stat"><div class="stat-icon">⚖️</div><div><div class="stat-value small-stat">${averageGroups.toFixed(1)}</div><div class="stat-label">Moyenne groupes / prof</div></div></article>
          ${statCard('Écart max-min', maxGroups - minGroups, '📊')}
        </div>
      </section>

      <section class="card">
        <div class="card-header"><div><h3>Résumé par encadrant</h3><p>Moyenne générale : ${averageGroups.toFixed(2)} groupe(s) et ${averageStudents.toFixed(2)} étudiant(s) par professeur.</p></div></div>
        ${dataTable({
          rows: grouped,
          columns: [
            { label: 'Encadrant', key: 'encadrant' },
            { label: 'Nombre de groupes', key: 'nombre_groupes' },
            { label: 'Nombre d étudiants', key: 'nombre_etudiants' },
            { label: 'État répartition', render: (r) => badge(fairnessText(r.nombre_groupes, averageGroups), fairnessType(r.nombre_groupes, averageGroups)) },
            { label: 'Groupes encadrés', render: (r) => escapeHtml(r.groupes.map((g) => g.code_groupe).join(', ')) }
          ]
        })}
      </section>

      <section class="card">
        <div class="card-header"><div><h3>Détails des groupes par encadrant</h3><p>Chaque carte montre les groupes affectés à un professeur.</p></div></div>
        ${grouped.length ? `<div class="encadrant-grid">${grouped.map((item) => encadrantCard(item, averageGroups)).join('')}</div>` : '<div class="empty">Aucune affectation à afficher pour le moment.</div>'}
      </section>
    `

    container.querySelector('#btn-generer-affectations')?.addEventListener('click', async () => {
      const result = await api.request('/affectation-encadrement/generer', { method: 'POST' })
      pushToast(`${getMessage(result)} (${result.nombreGroupesAffectes || 0} groupe(s))`, 'success')
      refresh()
    })
  } catch (error) {
    container.innerHTML = errorHtml(error)
  }
}
