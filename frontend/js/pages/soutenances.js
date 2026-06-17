import { badge, dataTable, deleteButton, errorHtml, field, loadingHtml, statCard, textInput } from '../components.js'
import { escapeHtml, getMessage, normalizeData, readForm, safeCount } from '../helpers.js'

function getPlanningConfig() {
  return {
    date_debut: localStorage.getItem('pfePlanningStartDate') || '',
    nombre_jours: localStorage.getItem('pfePlanningDays') || '2',
    duree_soutenance_minutes: localStorage.getItem('pfePlanningDuration') || '60',
    repos_prof_minutes: localStorage.getItem('pfePlanningRest') || '60',
    matin_debut: localStorage.getItem('pfePlanningMorningStart') || '09:00',
    matin_fin: localStorage.getItem('pfePlanningMorningEnd') || '12:00',
    apres_midi_debut: localStorage.getItem('pfePlanningAfternoonStart') || '14:00',
    apres_midi_fin: localStorage.getItem('pfePlanningAfternoonEnd') || '18:00'
  }
}

let operation = normalizeOperation(sessionStorage.getItem('lastSoutenanceOperation'))

function savePlanningConfig(values) {
  localStorage.setItem('pfePlanningStartDate', values.date_debut || '')
  localStorage.setItem('pfePlanningDays', values.nombre_jours || '2')
  localStorage.setItem('pfePlanningDuration', values.duree_soutenance_minutes || '60')
  localStorage.setItem('pfePlanningRest', values.repos_prof_minutes || '60')
  localStorage.setItem('pfePlanningMorningStart', values.matin_debut || '09:00')
  localStorage.setItem('pfePlanningMorningEnd', values.matin_fin || '12:00')
  localStorage.setItem('pfePlanningAfternoonStart', values.apres_midi_debut || '14:00')
  localStorage.setItem('pfePlanningAfternoonEnd', values.apres_midi_fin || '18:00')
}

function operationHtml() {
  if (!operation) return ''
  const details = Array.isArray(operation.details) && operation.details.length
    ? `<ul>${operation.details.map((detail) => `<li>${escapeHtml(detail)}</li>`).join('')}</ul>`
    : ''

  return `
    <section class="operation-alert ${escapeHtml(operation.type || '')}">
      <strong>${escapeHtml(operation.title || 'Operation terminee')}</strong>
      <span>${escapeHtml(operation.message || '')}</span>
      ${details}
    </section>
  `
}

function normalizeOperation(raw) {
  if (!raw) return null
  if (typeof raw === 'object') return raw

  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      if (parsed.title || parsed.details) return parsed
      if (parsed.message || parsed.data) return formatOperationResult(parsed)
    }
  } catch {
    // Anciennes valeurs non JSON : on les garde comme message simple.
  }

  return {
    type: 'success',
    title: 'Operation terminee',
    message: String(raw)
  }
}

function recommendationText(value) {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value.message === 'string') return value.message
  return ''
}

function formatOperationResult(result, endpoint = '') {
  const data = result?.data || {}
  const warning = result?.warning || data?.warning
  const details = []

  if ('total_creneaux_crees' in data) details.push(`${data.total_creneaux_crees} creneau(x) cree(s).`)
  if ('total_soutenances_creees' in data) details.push(`${data.total_soutenances_creees} soutenance(s) creee(s).`)
  if ('total_soutenances_planifiees' in data) details.push(`${data.total_soutenances_planifiees} soutenance(s) planifiee(s).`)
  if ('capacite_theorique' in data) details.push(`Capacite theorique : ${data.capacite_theorique} place(s).`)
  if (Array.isArray(data.soutenances_non_planifiees) && data.soutenances_non_planifiees.length) {
    details.push(`${data.soutenances_non_planifiees.length} soutenance(s) non planifiee(s).`)
  }

  const recommendation = recommendationText(data.recommandations)
  if (recommendation) details.push(recommendation)

  return {
    type: warning ? 'warning' : 'success',
    title: endpoint.includes('verifier') ? 'Verification terminee' : 'Operation terminee',
    message: getMessage(result),
    details
  }
}

function formatOperationError(error) {
  const data = error.data?.data || {}
  const details = []

  if ('total_soutenances' in data && 'capacite_max' in data) {
    details.push(`${data.total_soutenances} soutenance(s) a planifier pour ${data.capacite_max} place(s) disponible(s).`)
  }
  if ('manque' in data) details.push(`Il manque ${data.manque} place(s).`)
  if (data.recommandations?.nombre_jours_minimum) details.push(`Nombre de jours minimum recommande : ${data.recommandations.nombre_jours_minimum}.`)
  if (data.recommandations?.salles_minimum) details.push(`Nombre de salles minimum recommande : ${data.recommandations.salles_minimum}.`)

  const recommendation = recommendationText(data.recommandations)
  if (recommendation) details.push(recommendation)

  return {
    type: 'error',
    title: 'Operation bloquee',
    message: error.message,
    details
  }
}

async function runAction(api, pushToast, refresh, endpoint, options = {}) {
  try {
    const result = await api.request(endpoint, options)
    operation = formatOperationResult(result, endpoint)
    const data = result?.data || {}
    let type = result?.warning || data?.warning ? 'warning' : 'success'
    if (endpoint.includes('/generer') && Number(data.total_soutenances_creees || 0) === 0 && 'total_soutenances_creees' in data) type = 'warning'
    if (endpoint.includes('/planifier') && Number(data.total_soutenances_planifiees || 0) === 0 && 'total_soutenances_planifiees' in data) type = 'warning'
    pushToast(getMessage(result), type)
    if (!endpoint.includes('verifier')) {
      sessionStorage.setItem('lastSoutenanceOperation', JSON.stringify(operation))
      window.setTimeout(refresh, 350)
    }
  } catch (error) {
    operation = formatOperationError(error)
    sessionStorage.setItem('lastSoutenanceOperation', JSON.stringify(operation))
    pushToast(error.message, 'error')
    refresh?.()
  }
}

async function runGenerateAndPlan(api, pushToast, refresh, values) {
  try {
    const generation = await api.request('/soutenances/generer', { method: 'POST' })
    const planning = await api.request('/soutenances/planifier', {
      method: 'POST',
      body: { ...values, reinitialiser: true }
    })

    const gData = generation?.data || {}
    const pData = planning?.data || {}
    const warning = generation?.warning || planning?.warning || gData?.warning || pData?.warning

    operation = {
      type: warning ? 'warning' : 'success',
      title: 'Operation terminee',
      message: getMessage(planning),
      details: [
        `${Number(gData.total_soutenances_creees || 0)} soutenance(s) creee(s).`,
        `${Number(pData.total_soutenances_planifiees || 0)} soutenance(s) planifiee(s).`,
        `Capacite theorique : ${Number(pData.capacite_theorique || 0)} place(s).`
      ]
    }

    const type = warning || Number(pData.total_soutenances_planifiees || 0) === 0 ? 'warning' : 'success'
    pushToast(getMessage(planning), type)
    sessionStorage.setItem('lastSoutenanceOperation', JSON.stringify(operation))
    window.setTimeout(refresh, 350)
  } catch (error) {
    operation = formatOperationError(error)
    sessionStorage.setItem('lastSoutenanceOperation', JSON.stringify(operation))
    pushToast(error.message, 'error')
    refresh?.()
  }
}

function conseilDiagnostic(d, soutenancesError) {
  if (soutenancesError) return `La liste n'a pas pu etre chargee : ${soutenancesError}`
  if (safeCount(d.total_groupes) === 0) return 'Aucun groupe n existe encore. Cree ou importe les groupes avant de generer les soutenances.'
  if (safeCount(d.groupes_avec_encadrant) === 0) return 'Aucun groupe n a un encadrant. Lance d abord l affectation des encadrants.'
  if (safeCount(d.groupes_avec_info_pfe) === 0) return 'Aucune info PFE importee. Ajoute une feuille info-pfe dans le workbook ou importe les infos PFE.'
  if (safeCount(d.groupes_prets_sans_soutenance) === 0 && safeCount(d.soutenances_total) === 0) return 'Les groupes ne sont pas encore prets : il faut encadrant + info PFE pour chaque groupe.'
  if (safeCount(d.groupes_prets_sans_soutenance) === 0 && safeCount(d.soutenances_total) > 0) return 'Toutes les soutenances possibles sont deja creees. Lance maintenant la planification si elles ne sont pas encore planifiees.'
  return 'Les groupes prets peuvent etre transformes en soutenances. Ensuite, la planification respectera strictement les jours et horaires choisis.'
}

function planningConfigForm(config = getPlanningConfig()) {
  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h3>1. Configuration stricte du planning</h3>
          <p>La capacite est calculee avant planification : jours x salles x creneaux disponibles.</p>
        </div>
      </div>
      <form id="form-planning-config" class="form-grid four">
        ${field('Date de debut', `<input name="date_debut" type="date" value="${escapeHtml(config.date_debut)}" required />`)}
        ${field('Nombre de jours', textInput({ name: 'nombre_jours', type: 'number', value: config.nombre_jours, required: true }))}
        ${field('Duree soutenance', textInput({ name: 'duree_soutenance_minutes', type: 'number', value: config.duree_soutenance_minutes, required: true }))}
        ${field('Repos prof', textInput({ name: 'repos_prof_minutes', type: 'number', value: config.repos_prof_minutes, required: true }))}
        ${field('Matin debut', `<input name="matin_debut" type="time" value="${escapeHtml(config.matin_debut)}" required />`)}
        ${field('Matin fin', `<input name="matin_fin" type="time" value="${escapeHtml(config.matin_fin)}" required />`)}
        ${field('Apres-midi debut', `<input name="apres_midi_debut" type="time" value="${escapeHtml(config.apres_midi_debut)}" required />`)}
        ${field('Apres-midi fin', `<input name="apres_midi_fin" type="time" value="${escapeHtml(config.apres_midi_fin)}" required />`)}
        <button id="btn-generer-creneaux" class="btn primary" type="button">Generer creneaux</button>
        <button id="btn-generer-planning" class="btn warning" type="button">Generer planning</button>
      </form>
    </section>
  `
}

export async function render(container, { api, pushToast, refresh }) {
  container.innerHTML = loadingHtml()

  const raw = sessionStorage.getItem('lastSoutenanceOperation')
  if (raw) {
    operation = normalizeOperation(raw)
    sessionStorage.removeItem('lastSoutenanceOperation')
  }

  try {
    const [soutenancesR, sallesR, diagnosticR] = await Promise.allSettled([
      api.request('/soutenances'),
      api.request('/salles'),
      api.request('/soutenances/diagnostic')
    ])

    const data = {
      soutenancesError: soutenancesR.status === 'rejected' ? soutenancesR.reason?.message : null,
      sallesError: sallesR.status === 'rejected' ? sallesR.reason?.message : null,
      diagnosticError: diagnosticR.status === 'rejected' ? diagnosticR.reason?.message : null,
      soutenances: soutenancesR.status === 'fulfilled' ? (normalizeData(soutenancesR.value) || []) : [],
      salles: sallesR.status === 'fulfilled' ? (normalizeData(sallesR.value) || []) : [],
      diagnostic: diagnosticR.status === 'fulfilled' ? (normalizeData(diagnosticR.value) || {}) : {}
    }

    const d = data.diagnostic || {}
    const soutenances = data.soutenances || []
    const salles = data.salles || []
    const conseil = conseilDiagnostic(d, data.soutenancesError)

    container.innerHTML = `
      ${planningConfigForm()}

      <section class="grid two">
        <article class="card">
          <h3>2. Generer les soutenances</h3>
          <p>Cree les jurys puis affecte automatiquement les salles et les creneaux selon la configuration choisie.</p>
          <button id="btn-generer-soutenances" class="btn success" type="button">Generer soutenances</button>
        </article>
        <article class="card">
          <h3>Verification du planning</h3>
          <p>Detecte salle occupee, prof occupe, repos insuffisant, jury invalide.</p>
          <button id="btn-verifier-planning" class="btn primary" type="button">Verifier planning</button>
        </article>
      </section>

      ${operationHtml()}

      <section class="card soft diagnostic-card">
        <div class="card-header"><div><h3>Diagnostic avant generation</h3><p>${escapeHtml(conseil)}</p></div></div>
        ${data.diagnosticError ? `<div class="empty error-text">Diagnostic indisponible : ${escapeHtml(data.diagnosticError)}</div>` : `
          <div class="grid four">
            ${statCard('Groupes total', d.total_groupes || 0, '')}
            ${statCard('Avec encadrant', d.groupes_avec_encadrant || 0, '')}
            ${statCard('Avec info PFE', d.groupes_avec_info_pfe || 0, '')}
            ${statCard('Prets sans soutenance', d.groupes_prets_sans_soutenance || 0, '')}
          </div>
          <div class="grid four diagnostic-second-row">
            ${statCard('Soutenances total', d.soutenances_total || soutenances.length, '')}
            ${statCard('Jury affecte', d.soutenances_jury_affecte || 0, '')}
            ${statCard('Planifiees', d.soutenances_planifiees || 0, '')}
            ${statCard('Creneaux', d.creneaux_total || 0, '')}
          </div>
        `}
      </section>

      <section class="grid two">
        <article class="card">
          <h3>Capacite actuelle</h3>
          <p>${salles.length} salle(s) disponible(s). La capacite finale dependra des horaires stricts et de la duree choisie.</p>
          ${data.sallesError ? `<div class="empty error-text">Salles indisponibles : ${escapeHtml(data.sallesError)}</div>` : dataTable({
            rows: salles,
            columns: [
              { label: 'ID', key: 'id_salle' },
              { label: 'Salle', key: 'nom' },
              { label: 'Capacite', key: 'capacite' },
              { label: 'Statut', render: (r) => badge(r.statut || '-', r.statut === 'DISPONIBLE' ? 'ok' : 'warn') }
            ]
          })}
        </article>
        <article class="card">
          <h3>Modifier planning manuellement</h3>
          <p>Utilise les IDs si tu veux corriger une soutenance precise.</p>
          <form id="form-manual-planning" class="form-grid three">
            ${field('ID soutenance', textInput({ name: 'id_soutenance', type: 'number', placeholder: '1', required: true }))}
            ${field('ID salle', textInput({ name: 'id_salle', type: 'number', placeholder: salles[0]?.id_salle || '1', required: true }))}
            ${field('ID creneau', textInput({ name: 'id_creneau', type: 'number', placeholder: '1', required: true }))}
            <button class="btn ghost" type="submit">Modifier</button>
          </form>
        </article>
      </section>

      <section class="card">
        <div class="card-header"><div><h3>Liste des soutenances</h3><p>${soutenances.length} soutenance(s) trouvee(s).</p></div></div>
        ${data.soutenancesError ? `<div class="empty error-text">Impossible de charger les soutenances : ${escapeHtml(data.soutenancesError)}</div>` : dataTable({
          rows: soutenances,
          columns: [
            { label: 'ID', key: 'id_soutenance' },
            { label: 'Groupe', key: 'id_groupe' },
            { label: 'Salle', render: (r) => r.id_salle || '-' },
            { label: 'Creneau', render: (r) => r.id_creneau || '-' },
            { label: 'Jury 1', key: 'id_membre_jury_1' },
            { label: 'Jury 2', key: 'id_membre_jury_2' },
            { label: 'Statut', render: (r) => badge(r.statut || '-', r.statut === 'PLANIFIEE' ? 'ok' : 'warn') }
          ],
          actions: (r) => deleteButton(`/soutenances/${r.id_soutenance}`, 'Supprimer cette soutenance ?')
        })}
      </section>
    `

    const form = container.querySelector('#form-planning-config')

    function getPlanningValues() {
      const values = readForm(form)
      savePlanningConfig(values)
      return values
    }

    container.querySelector('#btn-generer-creneaux')?.addEventListener('click', () => {
      const values = getPlanningValues()
      if (!values.date_debut) {
        pushToast('Choisis la date de debut du planning.', 'error')
        return
      }
      runAction(api, pushToast, refresh, '/soutenances/generer-creneaux', {
        method: 'POST',
        body: { ...values, date_soutenance: values.date_debut }
      })
    })

    container.querySelector('#btn-generer-soutenances')?.addEventListener('click', () => {
      const values = getPlanningValues()
      if (!values.date_debut) {
        pushToast('Choisis la date de debut du planning.', 'error')
        return
      }
      runGenerateAndPlan(api, pushToast, refresh, values)
    })

    container.querySelector('#btn-generer-planning')?.addEventListener('click', () => {
      const values = getPlanningValues()
      if (!values.date_debut) {
        pushToast('Choisis la date de debut du planning.', 'error')
        return
      }
      const ok = window.confirm('Cette action va reconstruire le planning dans le nombre de jours choisi. Si la capacite est insuffisante, la generation sera bloquee avec des recommandations. Continuer ?')
      if (!ok) return
      runAction(api, pushToast, refresh, '/soutenances/planifier', {
        method: 'POST',
        body: { ...values, reinitialiser: true }
      })
    })

    container.querySelector('#btn-verifier-planning')?.addEventListener('click', () => {
      runAction(api, pushToast, refresh, '/soutenances/verifier-planning')
    })

    container.querySelector('#form-manual-planning')?.addEventListener('submit', (event) => {
      event.preventDefault()
      const values = readForm(event.currentTarget)
      const id = values.id_soutenance
      delete values.id_soutenance
      values.statut = 'PLANIFIEE'
      runAction(api, pushToast, refresh, `/soutenances/${id}/planning`, { method: 'PUT', body: values })
    })
  } catch (error) {
    container.innerHTML = errorHtml(error)
  }
}
