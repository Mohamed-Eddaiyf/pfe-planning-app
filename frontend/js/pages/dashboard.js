import { badge, dataTable, errorHtml, loadingHtml, statCard } from '../components.js'
import { escapeHtml, normalizeData } from '../helpers.js'

export async function render(container, { api }) {
  container.innerHTML = loadingHtml()

  try {
    const [resumeR, languesR, chargeR, anomaliesR] = await Promise.allSettled([
      api.request('/dashboard/resume'),
      api.request('/dashboard/langues-pfe'),
      api.request('/dashboard/charge-encadrants'),
      api.request('/dashboard/anomalies')
    ])

    const resume = normalizeData(resumeR.value || {}) || {}
    const langues = normalizeData(languesR.value || []) || []
    const charge = normalizeData(chargeR.value || {}) || {}
    const anomalies = normalizeData(anomaliesR.value || {}) || {}
    const encadrants = charge.encadrants || []
    const maxCharge = Math.max(...encadrants.map((e) => Number(e.nombre_etudiants || 0)), 1)

    container.innerHTML = `
      <section class="grid four">
        ${statCard('Étudiants', resume.total_etudiants, '🎓')}
        ${statCard('Professeurs', resume.total_professeurs, '👨‍🏫')}
        ${statCard('Groupes PFE', resume.total_groupes, '👥')}
        ${statCard('Soutenances', resume.total_soutenances, '🗓️')}
        ${statCard('Planifiées', resume.soutenances_planifiees, '✅')}
        ${statCard('Non planifiées', resume.soutenances_non_planifiees, '⏳')}
        ${statCard('Avec encadrant', resume.groupes_avec_encadrant, '🧭')}
        ${statCard('Anomalies', anomalies.total || 0, '⚠️')}
      </section>

      <section class="grid two">
        <article class="card">
          <div class="card-header"><div><h3>Charge des encadrants</h3><p>Contrôle rapide de l'équilibre de distribution.</p></div></div>
          <div class="progress-list">
            ${encadrants.slice(0, 8).map((e) => {
              const value = Number(e.nombre_etudiants || 0)
              const width = Math.round((value / maxCharge) * 100)
              return `
                <div class="progress-row">
                  <strong>${escapeHtml(`${e.prenom || ''} ${e.nom || ''}`.trim())}</strong>
                  <div class="progress-track"><div class="progress-fill" style="width: ${width}%"></div></div>
                  <span>${value}</span>
                </div>
              `
            }).join('') || '<div class="empty">Aucune charge disponible.</div>'}
          </div>
        </article>

        <article class="card">
          <div class="card-header"><div><h3>Langues des PFE</h3><p>Répartition des sujets par langue.</p></div></div>
          ${dataTable({
            rows: langues,
            columns: [
              { label: 'Langue', key: 'langue' },
              { label: 'Sujets', key: 'nombre_sujets' },
              { label: 'Pourcentage', render: (r) => `${escapeHtml(r.pourcentage || 0)}%` }
            ]
          })}
        </article>
      </section>

      <section class="card">
        <div class="card-header">
          <div><h3>Anomalies détectées</h3><p>Conflits de salle, jury incomplet, groupe sans encadrant, etc.</p></div>
          ${badge(`${anomalies.total || 0} anomalie(s)`, (anomalies.total || 0) > 0 ? 'err' : 'ok')}
        </div>
        ${dataTable({
          rows: anomalies.anomalies || [],
          columns: [
            { label: 'Gravité', render: (r) => badge(r.gravite || '-', r.gravite === 'critique' || r.gravite === 'ERREUR' ? 'err' : 'warn') },
            { label: 'Type', key: 'type' },
            { label: 'Message', key: 'message' }
          ]
        })}
      </section>
    `
  } catch (error) {
    container.innerHTML = errorHtml(error)
  }
}
