const fs = require('fs')
const path = require('path')

const DATA_DIR = path.join(__dirname, '../../data')
const DATA_FILE = path.join(DATA_DIR, 'planning-data.json')

const DEFAULT_PARAMETRES = {
  duree_soutenance_minutes: 60,
  repos_prof_minutes: 60,
  matin_debut: '09:00',
  matin_fin: '12:00',
  apres_midi_debut: '14:00',
  apres_midi_fin: '18:00',
  nombre_jours: 2
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9@._ -]+/g, ' ')
    .replace(/\s+/g, ' ')
}

function normalizeKey(value) {
  return normalizeText(value).replace(/[^a-z0-9]+/g, '')
}

function makeError(message, statusCode = 400, data = null) {
  const error = new Error(message)
  error.statusCode = statusCode
  if (data) error.data = data
  return error
}

function toNumber(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function normalizeLangueCode(value) {
  const normalized = normalizeText(value).toUpperCase()
  if (!normalized) return 'FR'
  if (['EN', 'ENG', 'ANGLAIS', 'ENGLISH'].includes(normalized)) return 'EN'
  if (['AR', 'ARA', 'ARABE', 'ARABIC'].includes(normalized)) return 'AR'
  if (['FR', 'FRA', 'FRANCAIS', 'FRENCH'].includes(normalized)) return 'FR'
  if (normalized.includes('ANGL') || normalized.includes('ENGL')) return 'EN'
  if (normalized.includes('ARAB')) return 'AR'
  return 'FR'
}

function defaultState() {
  return {
    meta: {
      mode: 'EXCEL_ONLY',
      sourceWorkbook: null,
      importedAt: null,
      importReport: null
    },
    filieres: [],
    langues: [
      { code: 'FR', libelle: 'Francais' },
      { code: 'EN', libelle: 'Anglais' },
      { code: 'AR', libelle: 'Arabe' }
    ],
    parametres: { ...DEFAULT_PARAMETRES },
    etudiants: [],
    professeurs: [],
    salles: [],
    groupes: [],
    affectations: [],
    infoPfe: [],
    pendingInfoPfe: [],
    creneaux: [],
    soutenances: [],
    nextIds: {
      filiere: 1,
      etudiant: 1,
      professeur: 1,
      salle: 1,
      groupe: 1,
      affectation: 1,
      infoPfe: 1,
      creneau: 1,
      soutenance: 1
    }
  }
}

function ensureDataDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true })
}

function ensureStateShape(state) {
  const base = defaultState()
  const result = {
    ...base,
    ...state,
    meta: { ...base.meta, ...(state.meta || {}) },
    parametres: { ...base.parametres, ...(state.parametres || {}) },
    nextIds: { ...base.nextIds, ...(state.nextIds || {}) }
  }

  for (const key of [
    'filieres',
    'langues',
    'etudiants',
    'professeurs',
    'salles',
    'groupes',
    'affectations',
    'infoPfe',
    'pendingInfoPfe',
    'creneaux',
    'soutenances'
  ]) {
    if (!Array.isArray(result[key])) result[key] = []
  }

  return result
}

function loadState() {
  ensureDataDir()
  if (!fs.existsSync(DATA_FILE)) {
    const state = defaultState()
    saveState(state)
    return state
  }

  try {
    return ensureStateShape(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')))
  } catch (error) {
    const state = defaultState()
    state.meta.importReport = {
      warning: 'Le fichier de donnees local etait illisible. Un etat vide a ete restaure.',
      error: error.message
    }
    saveState(state)
    return state
  }
}

function saveState(state) {
  ensureDataDir()
  fs.writeFileSync(DATA_FILE, JSON.stringify(ensureStateShape(state), null, 2), 'utf8')
}

function mutate(mutator) {
  const state = loadState()
  const result = mutator(state)
  saveState(state)
  return result
}

function nextId(state, key) {
  const value = Number(state.nextIds[key] || 1)
  state.nextIds[key] = value + 1
  return value
}

function resetState() {
  const state = defaultState()
  saveState(state)
  return state
}

function resetGeneratedData(state) {
  state.groupes = []
  state.affectations = []
  state.infoPfe = []
  state.pendingInfoPfe = []
  state.creneaux = []
  state.soutenances = []
  state.nextIds.groupe = 1
  state.nextIds.affectation = 1
  state.nextIds.infoPfe = 1
  state.nextIds.creneau = 1
  state.nextIds.soutenance = 1
}

function shortCodeFromName(name) {
  const normalized = normalizeText(name).toUpperCase()
  if (!normalized) return 'FIL'

  const known = {
    'INGENIERIE DES DONNEES': 'ID',
    'DONNEES': 'ID',
    'DATA': 'ID',
    'TRANSFORMATION DIGITALE ET INTELLIGENCE ARTIFICIELLE': 'TDIA',
    'TRANSFORMATION DIGITALE IA': 'TDIA',
    'INTELLIGENCE ARTIFICIELLE': 'TDIA'
  }

  for (const [needle, code] of Object.entries(known)) {
    if (normalized.includes(needle)) return code
  }

  const words = normalized
    .split(/\s+/)
    .filter(word => word.length > 2 && !['DES', 'LES', 'ET', 'DE', 'DU', 'LA'].includes(word))

  const acronym = words.map(word => word[0]).join('').slice(0, 6)
  return acronym || normalized.replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'FIL'
}

function uniqueCode(state, code, currentId = null) {
  const base = String(code || 'FIL').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'FIL'
  let candidate = base
  let index = 2
  while (state.filieres.some(f => f.code === candidate && f.id_filiere !== currentId)) {
    candidate = `${base}${index}`
    index += 1
  }
  return candidate
}

function upsertFiliere(state, filiereValue, nomValue = null) {
  const raw = String(filiereValue || nomValue || '').trim()
  if (!raw) return null

  const possibleCode = raw.length <= 12 && !raw.includes(' ') ? raw.toUpperCase() : shortCodeFromName(raw)
  const code = uniqueCode(state, possibleCode)
  const existing = state.filieres.find(f =>
    normalizeKey(f.code) === normalizeKey(possibleCode) ||
    normalizeKey(f.nom) === normalizeKey(raw)
  )

  if (existing) {
    if (nomValue && !existing.nom) existing.nom = String(nomValue).trim()
    return existing
  }

  const filiere = {
    id_filiere: nextId(state, 'filiere'),
    code,
    nom: String(nomValue || raw).trim()
  }
  state.filieres.push(filiere)
  return filiere
}

function getFiliere(state, idOrCode) {
  return state.filieres.find(f =>
    String(f.id_filiere) === String(idOrCode) ||
    normalizeKey(f.code) === normalizeKey(idOrCode) ||
    normalizeKey(f.nom) === normalizeKey(idOrCode)
  ) || null
}

function enrichEtudiant(state, etudiant) {
  const filiere = getFiliere(state, etudiant.id_filiere)
  return {
    ...etudiant,
    code_filiere: filiere?.code || null,
    nom_filiere: filiere?.nom || null
  }
}

function findStudentDuplicate(state, etudiant, excludedId = null) {
  const code = normalizeKey(etudiant.code_etudiant)
  const emailA = normalizeKey(etudiant.email_academique)
  const emailP = normalizeKey(etudiant.email_personnel)
  const nom = normalizeText(etudiant.nom)
  const prenom = normalizeText(etudiant.prenom)

  return state.etudiants.find(row => {
    if (excludedId && row.id_etudiant === excludedId) return false
    if (code && normalizeKey(row.code_etudiant) === code) return true
    if (emailA && normalizeKey(row.email_academique) === emailA) return true
    if (emailP && normalizeKey(row.email_personnel) === emailP) return true
    return nom && prenom &&
      normalizeText(row.nom) === nom &&
      normalizeText(row.prenom) === prenom &&
      String(row.id_filiere) === String(etudiant.id_filiere)
  }) || null
}

function findProfessorDuplicate(state, professeur, excludedId = null) {
  const wanted = [
    `${normalizeText(professeur.nom)}|${normalizeText(professeur.prenom)}`,
    `${normalizeText(professeur.prenom)}|${normalizeText(professeur.nom)}`
  ]
  return state.professeurs.find(row => {
    if (excludedId && row.id_professeur === excludedId) return false
    const keys = [
      `${normalizeText(row.nom)}|${normalizeText(row.prenom)}`,
      `${normalizeText(row.prenom)}|${normalizeText(row.nom)}`
    ]
    return keys.some(key => wanted.includes(key))
  }) || null
}

function importWorkbookData(payload) {
  return mutate(state => {
    const replaceAll = payload.replaceAll !== false

    state.meta.sourceWorkbook = payload.sourceWorkbook || null
    state.meta.importedAt = new Date().toISOString()
    state.meta.importReport = payload.report || null
    state.parametres = { ...state.parametres, ...(payload.parametres || {}) }

    if (replaceAll) {
      state.etudiants = []
      state.professeurs = []
      state.salles = []
      state.filieres = []
      state.nextIds.filiere = 1
      state.nextIds.etudiant = 1
      state.nextIds.professeur = 1
      state.nextIds.salle = 1
      resetGeneratedData(state)
    }

    for (const filiereRow of payload.filieres || []) {
      upsertFiliere(state, filiereRow.code || filiereRow.nom, filiereRow.nom || filiereRow.code)
    }

    const importErrors = []
    const duplicates = []

    for (const row of payload.etudiants || []) {
      const filiere = upsertFiliere(state, row.code_filiere || row.filiere || row.nom_filiere, row.nom_filiere || row.filiere)
      if (!row.nom || !row.prenom) {
        importErrors.push({ type: 'etudiant', row, message: 'Nom ou prenom manquant.' })
        continue
      }
      if (!filiere) {
        importErrors.push({ type: 'etudiant', row, message: 'Filiere manquante.' })
        continue
      }

      const etudiant = {
        id_etudiant: nextId(state, 'etudiant'),
        code_etudiant: row.code_etudiant || null,
        nom: String(row.nom).trim(),
        prenom: String(row.prenom).trim(),
        email_personnel: row.email_personnel || null,
        email_academique: row.email_academique || null,
        id_filiere: filiere.id_filiere,
        statut: row.statut || 'ACTIF'
      }

      if (findStudentDuplicate(state, etudiant)) {
        duplicates.push({ type: 'etudiant', row: etudiant })
        continue
      }

      state.etudiants.push(etudiant)
    }

    for (const row of payload.professeurs || []) {
      if (!row.nom || !row.prenom) {
        importErrors.push({ type: 'professeur', row, message: 'Nom ou prenom manquant.' })
        continue
      }

      const professeur = {
        id_professeur: nextId(state, 'professeur'),
        nom: String(row.nom).trim(),
        prenom: String(row.prenom).trim(),
        specialite: row.specialite || null,
        langue_code: normalizeLangueCode(row.langue_code || row.langue),
        statut: row.statut || 'ACTIF'
      }

      if (findProfessorDuplicate(state, professeur)) {
        duplicates.push({ type: 'professeur', row: professeur })
        continue
      }

      state.professeurs.push(professeur)
    }

    for (const row of payload.salles || []) {
      if (!row.nom) {
        importErrors.push({ type: 'salle', row, message: 'Nom de salle manquant.' })
        continue
      }

      state.salles.push({
        id_salle: nextId(state, 'salle'),
        nom: String(row.nom).trim(),
        capacite: toNumber(row.capacite, 30),
        statut: row.statut || 'DISPONIBLE'
      })
    }

    for (const row of payload.groupes || []) {
      createGroupFromStudentCodes(state, row)
    }

    if (replaceAll) {
      state.pendingInfoPfe = (payload.infoPfe || []).map(row => ({ ...row }))
    } else {
      state.pendingInfoPfe.push(...(payload.infoPfe || []).map(row => ({ ...row })))
    }
    resolvePendingInfoPfe(state)

    return {
      success: true,
      message: 'Workbook importe en mode Excel-only.',
      mode: 'EXCEL_ONLY',
      sourceWorkbook: state.meta.sourceWorkbook,
      totals: {
        filieres: state.filieres.length,
        etudiants: state.etudiants.length,
        professeurs: state.professeurs.length,
        salles: state.salles.length,
        groupes: state.groupes.length,
        infos_pfe: state.infoPfe.length,
        infos_pfe_en_attente: state.pendingInfoPfe.length,
        parametres: Object.keys(payload.parametres || {}).length,
        doublons_ignores: duplicates.length,
        erreurs: importErrors.length
      },
      duplicates,
      erreurs: importErrors,
      report: state.meta.importReport
    }
  })
}

function createGroupFromStudentCodes(state, row) {
  const codes = []
  for (const key of ['code_etudiant_1', 'code_etudiant_2', 'code_etudiant', 'etudiant_1', 'etudiant_2']) {
    if (row[key]) codes.push(String(row[key]).trim())
  }
  if (Array.isArray(row.codes_etudiants)) {
    row.codes_etudiants.forEach(code => code && codes.push(String(code).trim()))
  }

  const studentIds = codes
    .map(code => state.etudiants.find(e => normalizeKey(e.code_etudiant) === normalizeKey(code)))
    .filter(Boolean)
    .map(e => e.id_etudiant)

  const uniqueIds = [...new Set(studentIds)]
  if (!uniqueIds.length) return null

  const overlappingGroups = state.groupes.filter(g => g.etudiantIds.some(id => uniqueIds.includes(id)))
  const exactExisting = overlappingGroups.find(g =>
    uniqueIds.every(id => g.etudiantIds.includes(id)) &&
    g.etudiantIds.every(id => uniqueIds.includes(id))
  )
  if (exactExisting) {
    if (row.code_groupe && !state.groupes.some(g => g.id_groupe !== exactExisting.id_groupe && normalizeKey(g.code_groupe) === normalizeKey(row.code_groupe))) {
      exactExisting.code_groupe = row.code_groupe
    }
    return exactExisting
  }

  if (overlappingGroups.length) {
    cascadeDeleteGroups(state, overlappingGroups.map(g => g.id_groupe))
    state.groupes = state.groupes.filter(g => !overlappingGroups.some(existing => existing.id_groupe === g.id_groupe))
  }

  const groupe = {
    id_groupe: nextId(state, 'groupe'),
    code_groupe: row.code_groupe || generateNextCodeGroupe(state),
    taille: uniqueIds.length,
    statut: 'EN_ATTENTE',
    etudiantIds: uniqueIds
  }
  state.groupes.push(groupe)
  return groupe
}

function findGroupForInfoRow(state, row) {
  if (row.code_etudiant_1 || row.code_etudiant_2) {
    const byStudentCodes = createGroupFromStudentCodes(state, row)
    if (byStudentCodes) return byStudentCodes
  }

  if (row.id_groupe) {
    const byId = state.groupes.find(g => String(g.id_groupe) === String(row.id_groupe))
    if (byId) return byId
  }

  if (row.code_groupe) {
    const byCode = state.groupes.find(g => normalizeKey(g.code_groupe) === normalizeKey(row.code_groupe))
    if (byCode) return byCode
  }

  let student = null
  if (row.code_etudiant) {
    student = state.etudiants.find(e => normalizeKey(e.code_etudiant) === normalizeKey(row.code_etudiant))
  }

  if (!student && row.nom && row.prenom) {
    student = state.etudiants.find(e =>
      (normalizeText(e.nom) === normalizeText(row.nom) && normalizeText(e.prenom) === normalizeText(row.prenom)) ||
      (normalizeText(e.nom) === normalizeText(row.prenom) && normalizeText(e.prenom) === normalizeText(row.nom))
    )
  }

  if (!student) return null
  return state.groupes.find(g => g.etudiantIds.includes(student.id_etudiant)) || null
}

function upsertInfoPfe(state, data) {
  const existing = state.infoPfe.find(row => row.id_groupe === data.id_groupe)
  if (existing) {
    existing.langue_code = normalizeLangueCode(data.langue_code)
    existing.intitule_rapport = data.intitule_rapport
    existing.description = data.description || null
    existing.statut = data.statut || 'SAISI'
    return existing
  }

  const info = {
    id_info_pfe: nextId(state, 'infoPfe'),
    id_groupe: data.id_groupe,
    langue_code: normalizeLangueCode(data.langue_code),
    intitule_rapport: data.intitule_rapport,
    description: data.description || null,
    statut: data.statut || 'SAISI'
  }
  state.infoPfe.push(info)
  return info
}

function resolvePendingInfoPfe(state) {
  const stillPending = []
  for (const row of state.pendingInfoPfe || []) {
    if (!row.intitule_rapport) {
      stillPending.push({ ...row, erreur: 'Intitule PFE manquant.' })
      continue
    }

    const groupe = findGroupForInfoRow(state, row)
    if (!groupe) {
      stillPending.push(row)
      continue
    }

    upsertInfoPfe(state, {
      id_groupe: groupe.id_groupe,
      langue_code: row.langue_code,
      intitule_rapport: row.intitule_rapport,
      description: row.description
    })
  }
  state.pendingInfoPfe = stillPending
}

function generateNextCodeGroupe(state) {
  const maxId = Math.max(0, ...state.groupes.map(g => Number(g.id_groupe) || 0))
  return `G${String(maxId + 1).padStart(3, '0')}`
}

function getGroupStudents(state, groupe) {
  return (groupe.etudiantIds || [])
    .map(id => state.etudiants.find(e => e.id_etudiant === id))
    .filter(Boolean)
    .map(e => enrichEtudiant(state, e))
}

function enrichGroupe(state, groupe) {
  return {
    id_groupe: groupe.id_groupe,
    code_groupe: groupe.code_groupe,
    taille: groupe.taille,
    statut: groupe.statut,
    etudiants: getGroupStudents(state, groupe)
  }
}

function getEtudiants() {
  const state = loadState()
  return state.etudiants.map(e => enrichEtudiant(state, e))
}

function getProfesseurs() {
  return loadState().professeurs.slice().sort((a, b) =>
    `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`)
  )
}

function getSalles() {
  return loadState().salles.slice().sort((a, b) => a.id_salle - b.id_salle)
}

function getFilieres() {
  return loadState().filieres.slice().sort((a, b) => a.code.localeCompare(b.code))
}

function createEtudiant(data) {
  return mutate(state => {
    const filiere = getFiliere(state, data.id_filiere || data.code_filiere || data.filiere)
      || upsertFiliere(state, data.code_filiere || data.filiere || data.id_filiere, data.nom_filiere)
    if (!filiere) throw makeError('Filiere obligatoire.')

    const etudiant = {
      id_etudiant: nextId(state, 'etudiant'),
      code_etudiant: data.code_etudiant || null,
      nom: data.nom,
      prenom: data.prenom,
      email_personnel: data.email_personnel || null,
      email_academique: data.email_academique || null,
      id_filiere: filiere.id_filiere,
      statut: data.statut || 'ACTIF'
    }
    if (findStudentDuplicate(state, etudiant)) throw makeError('Etudiant deja existant.', 409)
    state.etudiants.push(etudiant)
    return enrichEtudiant(state, etudiant)
  })
}

function deleteEtudiant(id) {
  return mutate(state => {
    const numericId = Number(id)
    const index = state.etudiants.findIndex(e => e.id_etudiant === numericId)
    if (index === -1) return 0

    state.etudiants.splice(index, 1)
    const affectedGroups = state.groupes.filter(g => g.etudiantIds.includes(numericId))
    for (const group of affectedGroups) {
      group.etudiantIds = group.etudiantIds.filter(studentId => studentId !== numericId)
      group.taille = group.etudiantIds.length
    }
    const emptyGroupIds = state.groupes.filter(g => !g.etudiantIds.length).map(g => g.id_groupe)
    state.groupes = state.groupes.filter(g => g.etudiantIds.length)
    cascadeDeleteGroups(state, emptyGroupIds)
    resolvePendingInfoPfe(state)
    return 1
  })
}

function resetAllEtudiants() {
  return mutate(state => {
    const details = [
      ['soutenance', state.soutenances.length],
      ['info_pfe', state.infoPfe.length],
      ['affectation_encadrement', state.affectations.length],
      ['groupe_pfe', state.groupes.length],
      ['etudiant', state.etudiants.length]
    ]
    state.etudiants = []
    resetGeneratedData(state)
    return details.map(([table, lignes_supprimees]) => ({ table, lignes_supprimees }))
  })
}

function createProfesseur(data) {
  return mutate(state => {
    if (!data.nom || !data.prenom) throw makeError('Nom et prenom obligatoires.')
    const professeur = {
      id_professeur: nextId(state, 'professeur'),
      nom: String(data.nom).trim(),
      prenom: String(data.prenom).trim(),
      specialite: data.specialite || null,
      langue_code: normalizeLangueCode(data.langue_code),
      statut: data.statut || 'ACTIF'
    }
    if (findProfessorDuplicate(state, professeur)) throw makeError('Professeur deja existant.', 409)
    state.professeurs.push(professeur)
    return professeur
  })
}

function getProfessorUsage(state, id) {
  const affectations = state.affectations.filter(a => a.id_encadrant === id).length
  const soutenancesJury = state.soutenances.filter(s => s.id_membre_jury_1 === id || s.id_membre_jury_2 === id).length
  return {
    affectations_encadrement: affectations,
    soutenances_jury: soutenancesJury,
    total: affectations + soutenancesJury
  }
}

function deleteProfesseur(id, force = false) {
  return mutate(state => {
    const numericId = Number(id)
    const index = state.professeurs.findIndex(p => p.id_professeur === numericId)
    if (index === -1) return { affectedRows: 0 }

    const usage = getProfessorUsage(state, numericId)
    if (usage.total > 0 && !force) {
      throw makeError(
        `Impossible de supprimer ce professeur car il est utilise dans ${usage.affectations_encadrement} affectation(s) et ${usage.soutenances_jury} soutenance(s).`,
        409,
        { canForceDelete: true, usage }
      )
    }

    if (force) {
      const groupIds = state.affectations.filter(a => a.id_encadrant === numericId).map(a => a.id_groupe)
      state.soutenances = state.soutenances.filter(s =>
        !groupIds.includes(s.id_groupe) &&
        s.id_membre_jury_1 !== numericId &&
        s.id_membre_jury_2 !== numericId
      )
      state.affectations = state.affectations.filter(a => a.id_encadrant !== numericId)
      state.groupes.forEach(g => {
        if (groupIds.includes(g.id_groupe)) g.statut = 'EN_ATTENTE'
      })
    }

    const professeur = state.professeurs.splice(index, 1)[0]
    return { affectedRows: 1, professeur, usage_supprime: force ? usage : null }
  })
}

function resetAllProfesseurs() {
  return mutate(state => {
    const details = [
      ['soutenance', state.soutenances.length],
      ['affectation_encadrement', state.affectations.length],
      ['professeur', state.professeurs.length]
    ]
    state.soutenances = []
    state.affectations = []
    state.professeurs = []
    state.groupes.forEach(g => { g.statut = 'EN_ATTENTE' })
    state.nextIds.professeur = 1
    state.nextIds.affectation = 1
    state.nextIds.soutenance = 1
    return details.map(([table, lignes_supprimees]) => ({ table, lignes_supprimees }))
  })
}

function createSalle(data) {
  return mutate(state => {
    if (!data.nom) throw makeError('Nom de salle obligatoire.')
    const salle = {
      id_salle: nextId(state, 'salle'),
      nom: String(data.nom).trim(),
      capacite: toNumber(data.capacite, 30),
      statut: data.statut || 'DISPONIBLE'
    }
    state.salles.push(salle)
    return salle
  })
}

function deleteSalle(id) {
  return mutate(state => {
    const numericId = Number(id)
    if (state.soutenances.some(s => s.id_salle === numericId)) {
      throw makeError('Impossible de supprimer cette salle car elle est deja utilisee dans une soutenance.', 409)
    }
    const before = state.salles.length
    state.salles = state.salles.filter(s => s.id_salle !== numericId)
    return before - state.salles.length
  })
}

function createFiliere(data) {
  return mutate(state => upsertFiliere(state, data.code || data.nom, data.nom || data.code))
}

function getEtudiantsDisponibles(search = '') {
  const state = loadState()
  const used = new Set(state.groupes.flatMap(g => g.etudiantIds || []))
  const term = normalizeText(search)
  return state.etudiants
    .filter(e => e.statut === 'ACTIF')
    .filter(e => !used.has(e.id_etudiant))
    .filter(e => {
      if (!term) return true
      return [e.nom, e.prenom, e.code_etudiant, e.email_academique, e.email_personnel]
        .some(value => normalizeText(value).includes(term))
    })
    .map(e => enrichEtudiant(state, e))
    .sort((a, b) => `${a.code_filiere} ${a.nom} ${a.prenom}`.localeCompare(`${b.code_filiere} ${b.nom} ${b.prenom}`))
}

function getAllGroupes() {
  const state = loadState()
  return state.groupes.map(g => enrichGroupe(state, g))
}

function getGroupeById(id) {
  const state = loadState()
  const groupe = state.groupes.find(g => String(g.id_groupe) === String(id))
  return groupe ? enrichGroupe(state, groupe) : null
}

function createBinome(id1, id2) {
  return mutate(state => {
    const first = Number(id1)
    const second = Number(id2)
    if (!first || !second || first === second) throw makeError('Un binome doit contenir deux etudiants differents.')
    const students = [first, second].map(id => state.etudiants.find(e => e.id_etudiant === id))
    if (students.some(student => !student)) throw makeError('Un ou plusieurs etudiants sont introuvables.')
    if (students.some(student => student.statut !== 'ACTIF')) throw makeError('Un ou plusieurs etudiants ne sont pas actifs.')
    if (state.groupes.some(g => g.etudiantIds.includes(first) || g.etudiantIds.includes(second))) {
      throw makeError('Un ou plusieurs etudiants appartiennent deja a un groupe.')
    }

    const groupe = {
      id_groupe: nextId(state, 'groupe'),
      code_groupe: generateNextCodeGroupe(state),
      taille: 2,
      statut: 'EN_ATTENTE',
      etudiantIds: [first, second]
    }
    state.groupes.push(groupe)
    resolvePendingInfoPfe(state)
    return enrichGroupe(state, groupe)
  })
}

function genererMonomes() {
  return mutate(state => {
    const used = new Set(state.groupes.flatMap(g => g.etudiantIds || []))
    const disponibles = state.etudiants.filter(e => e.statut === 'ACTIF' && !used.has(e.id_etudiant))
    const groupesCrees = []

    for (const etudiant of disponibles) {
      const groupe = {
        id_groupe: nextId(state, 'groupe'),
        code_groupe: generateNextCodeGroupe(state),
        taille: 1,
        statut: 'EN_ATTENTE',
        etudiantIds: [etudiant.id_etudiant]
      }
      state.groupes.push(groupe)
      groupesCrees.push(enrichGroupe(state, groupe))
    }

    resolvePendingInfoPfe(state)
    return {
      total_etudiants_sans_groupe: disponibles.length,
      total_groupes_crees: groupesCrees.length,
      groupes_crees: groupesCrees
    }
  })
}

function cascadeDeleteGroups(state, groupIds) {
  state.affectations = state.affectations.filter(a => !groupIds.includes(a.id_groupe))
  state.infoPfe = state.infoPfe.filter(i => !groupIds.includes(i.id_groupe))
  state.soutenances = state.soutenances.filter(s => !groupIds.includes(s.id_groupe))
}

function deleteGroupe(id) {
  return mutate(state => {
    const numericId = Number(id)
    const before = state.groupes.length
    state.groupes = state.groupes.filter(g => g.id_groupe !== numericId)
    if (before === state.groupes.length) return 0
    cascadeDeleteGroups(state, [numericId])
    return 1
  })
}

function genererAffectationEncadrants() {
  return mutate(state => {
    const groupes = state.groupes.filter(g => !state.affectations.some(a => a.id_groupe === g.id_groupe))
    const professeurs = state.professeurs.filter(p => p.statut === 'ACTIF')
    if (!groupes.length) {
      return { message: 'Tous les groupes ont deja un encadrant.', nombreGroupesAffectes: 0, affectations: [] }
    }
    if (!professeurs.length) throw makeError('Aucun professeur actif trouve.')

    const affectations = []
    for (const groupe of groupes) {
      const charge = professeurs
        .map(prof => {
          const profAffectations = state.affectations.filter(a => a.id_encadrant === prof.id_professeur)
          const nombreGroupes = profAffectations.length
          const nombreEtudiants = profAffectations.reduce((sum, a) => {
            const g = state.groupes.find(item => item.id_groupe === a.id_groupe)
            return sum + Number(g?.taille || 0)
          }, 0)
          return { ...prof, nombreGroupes, nombreEtudiants }
        })
        .sort((a, b) => {
          if (a.nombreEtudiants !== b.nombreEtudiants) return a.nombreEtudiants - b.nombreEtudiants
          return a.nombreGroupes - b.nombreGroupes
        })

      const encadrant = charge[0]
      const affectation = {
        id_affectation: nextId(state, 'affectation'),
        id_groupe: groupe.id_groupe,
        id_encadrant: encadrant.id_professeur,
        statut: 'AFFECTE'
      }
      state.affectations.push(affectation)
      groupe.statut = 'AFFECTE'
      affectations.push({
        id_groupe: groupe.id_groupe,
        code_groupe: groupe.code_groupe,
        taille: groupe.taille,
        id_encadrant: encadrant.id_professeur,
        encadrant: `${encadrant.nom} ${encadrant.prenom}`.trim()
      })
    }

    return {
      message: 'Affectation automatique des encadrants terminee avec succes.',
      nombreGroupesAffectes: affectations.length,
      affectations
    }
  })
}

function getAffectationsEncadrement() {
  const state = loadState()
  return state.affectations.map(a => {
    const groupe = state.groupes.find(g => g.id_groupe === a.id_groupe)
    const prof = state.professeurs.find(p => p.id_professeur === a.id_encadrant)
    return {
      id_groupe: a.id_groupe,
      code_groupe: groupe?.code_groupe || null,
      taille: groupe?.taille || 0,
      id_encadrant: a.id_encadrant,
      nom_encadrant: prof?.nom || null,
      prenom_encadrant: prof?.prenom || null,
      statut: a.statut
    }
  })
}

function getAllInfoPfe() {
  const state = loadState()
  return state.infoPfe.map(info => {
    const groupe = state.groupes.find(g => g.id_groupe === info.id_groupe)
    return {
      ...info,
      code_groupe: groupe?.code_groupe || null,
      taille: groupe?.taille || null
    }
  })
}

function getGroupesSansInfoPfe() {
  const state = loadState()
  const withInfo = new Set(state.infoPfe.map(info => info.id_groupe))
  return state.groupes.filter(g => !withInfo.has(g.id_groupe)).map(g => enrichGroupe(state, g))
}

function createInfoPfe(data) {
  return mutate(state => {
    if (!data.id_groupe || !data.intitule_rapport) throw makeError('id_groupe et intitule_rapport obligatoires.')
    const info = upsertInfoPfe(state, data)
    return { ...info }
  })
}

function updateInfoPfe(id, data) {
  return mutate(state => {
    const info = state.infoPfe.find(i => String(i.id_info_pfe) === String(id))
    if (!info) return 0
    info.langue_code = normalizeLangueCode(data.langue_code)
    info.intitule_rapport = data.intitule_rapport
    info.description = data.description || null
    info.statut = data.statut || 'SAISI'
    return 1
  })
}

function deleteInfoPfe(id) {
  return mutate(state => {
    const before = state.infoPfe.length
    state.infoPfe = state.infoPfe.filter(i => String(i.id_info_pfe) !== String(id))
    state.soutenances = state.soutenances.filter(s => {
      const info = state.infoPfe.find(i => i.id_groupe === s.id_groupe)
      return Boolean(info)
    })
    return before - state.infoPfe.length
  })
}

function getDiagnosticSoutenancesFromState(state) {
  const groupsWithEncadrant = new Set(state.affectations.map(a => a.id_groupe))
  const groupsWithInfo = new Set(state.infoPfe.map(i => i.id_groupe))
  const groupsWithSoutenance = new Set(state.soutenances.map(s => s.id_groupe))
  const ready = state.groupes.filter(g => groupsWithEncadrant.has(g.id_groupe) && groupsWithInfo.has(g.id_groupe))
  return {
    total_groupes: state.groupes.length,
    groupes_avec_encadrant: groupsWithEncadrant.size,
    groupes_avec_info_pfe: groupsWithInfo.size,
    groupes_prets: ready.length,
    groupes_prets_sans_soutenance: ready.filter(g => !groupsWithSoutenance.has(g.id_groupe)).length,
    soutenances_total: state.soutenances.length,
    soutenances_jury_affecte: state.soutenances.filter(s => s.statut === 'JURY_AFFECTE').length,
    soutenances_planifiees: state.soutenances.filter(s => s.statut === 'PLANIFIEE').length,
    salles_disponibles: state.salles.filter(s => s.statut === 'DISPONIBLE').length,
    creneaux_total: state.creneaux.length,
    infos_pfe_en_attente: state.pendingInfoPfe.length
  }
}

function getDiagnosticSoutenances() {
  return getDiagnosticSoutenancesFromState(loadState())
}

function getAllSoutenances() {
  return loadState().soutenances.slice().sort((a, b) => b.id_soutenance - a.id_soutenance)
}

function getSoutenanceById(id) {
  return loadState().soutenances.find(s => String(s.id_soutenance) === String(id)) || null
}

function getGroupesPretsPourSoutenance(state) {
  const groupsWithSoutenance = new Set(state.soutenances.map(s => s.id_groupe))
  return state.groupes
    .map(groupe => ({
      groupe,
      affectation: state.affectations.find(a => a.id_groupe === groupe.id_groupe),
      info: state.infoPfe.find(i => i.id_groupe === groupe.id_groupe)
    }))
    .filter(item => item.affectation && item.info && !groupsWithSoutenance.has(item.groupe.id_groupe))
}

function creerSoutenancesManquantes(state) {
  const groupes = getGroupesPretsPourSoutenance(state)
  const professeurs = state.professeurs.filter(p => p.statut === 'ACTIF')
  const charges = new Map()
  state.soutenances.forEach(s => {
    if (s.id_membre_jury_1) charges.set(s.id_membre_jury_1, (charges.get(s.id_membre_jury_1) || 0) + 1)
    if (s.id_membre_jury_2) charges.set(s.id_membre_jury_2, (charges.get(s.id_membre_jury_2) || 0) + 1)
  })

  const soutenancesCreees = []
  const groupesNonTraites = []

  for (const item of groupes) {
    const encadrantId = item.affectation.id_encadrant
    const jurys = professeurs
      .filter(p => p.id_professeur !== encadrantId)
      .map(p => ({ ...p, charge: charges.get(p.id_professeur) || 0 }))
      .sort((a, b) => a.charge - b.charge)

    if (jurys.length < 2) {
      groupesNonTraites.push({
        id_groupe: item.groupe.id_groupe,
        code_groupe: item.groupe.code_groupe,
        raison: 'Nombre insuffisant de professeurs disponibles pour former le jury.'
      })
      continue
    }

    const soutenance = {
      id_soutenance: nextId(state, 'soutenance'),
      id_groupe: item.groupe.id_groupe,
      id_salle: null,
      id_creneau: null,
      id_membre_jury_1: jurys[0].id_professeur,
      id_membre_jury_2: jurys[1].id_professeur,
      statut: 'JURY_AFFECTE'
    }
    state.soutenances.push(soutenance)
    charges.set(jurys[0].id_professeur, (charges.get(jurys[0].id_professeur) || 0) + 1)
    charges.set(jurys[1].id_professeur, (charges.get(jurys[1].id_professeur) || 0) + 1)
    soutenancesCreees.push({ ...soutenance, code_groupe: item.groupe.code_groupe })
  }

  return {
    total_groupes_prets: groupes.length,
    total_soutenances_creees: soutenancesCreees.length,
    soutenances_creees: soutenancesCreees,
    groupes_non_traites: groupesNonTraites
  }
}

function genererSoutenancesAutomatiquement() {
  return mutate(state => {
    const result = creerSoutenancesManquantes(state)
    return {
      ...result,
      diagnostic: getDiagnosticSoutenancesFromState(state)
    }
  })
}

function normalizeTimeValue(time) {
  if (time === null || time === undefined || String(time).trim() === '') return null
  const value = String(time).trim()
  if (/^\d{1,2}h(\d{1,2})?$/i.test(value)) {
    const [hours, minutes = '0'] = value.toLowerCase().split('h')
    return `${String(Number(hours)).padStart(2, '0')}:${String(Number(minutes || 0)).padStart(2, '0')}`
  }
  if (/^\d{1,2}:\d{1,2}(:\d{1,2})?$/.test(value)) {
    const parts = value.split(':')
    return `${String(Number(parts[0])).padStart(2, '0')}:${String(Number(parts[1] || 0)).padStart(2, '0')}`
  }
  return value.slice(0, 5)
}

function timeToMinutes(time) {
  const normalized = normalizeTimeValue(time)
  if (!normalized) throw makeError('Horaire manquant.')
  const [hours, minutes] = normalized.split(':').map(Number)
  if (Number.isNaN(hours) || Number.isNaN(minutes)) throw makeError(`Format horaire invalide : ${time}`)
  return hours * 60 + minutes
}

function minutesToTime(totalMinutes) {
  const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0')
  const m = String(totalMinutes % 60).padStart(2, '0')
  return `${h}:${m}:00`
}

function formatDateKey(value) {
  if (!value) return null
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
  }
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
  const fr = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (fr) return `${fr[3]}-${String(Number(fr[2])).padStart(2, '0')}-${String(Number(fr[1])).padStart(2, '0')}`
  return text.slice(0, 10)
}

function dateKeyToDate(dateKey) {
  const key = formatDateKey(dateKey)
  if (!key) return null
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function isWeekendDate(dateKey) {
  const date = dateKeyToDate(dateKey)
  if (!date) return false
  const day = date.getDay()
  return day === 0 || day === 6
}

function addDays(dateKey, days) {
  const date = dateKeyToDate(dateKey)
  if (!date) throw makeError(`Date invalide : ${dateKey}`)
  date.setDate(date.getDate() + days)
  return formatDateKey(date)
}

function nextWorkingDate(dateKey) {
  let current = formatDateKey(dateKey)
  while (isWeekendDate(current)) current = addDays(current, 1)
  return current
}

function getWorkingDays(startDate, count) {
  const days = []
  let current = nextWorkingDate(startDate)
  while (days.length < count) {
    current = nextWorkingDate(current)
    days.push(current)
    current = addDays(current, 1)
  }
  return days
}

function getPlanningParams(state, options = {}) {
  const params = { ...state.parametres, ...options }
  const nombreJours = Math.max(1, Math.floor(toNumber(params.nombre_jours, DEFAULT_PARAMETRES.nombre_jours)))
  const duree = Math.max(1, Math.floor(toNumber(params.duree_soutenance_minutes ?? params.duree_soutenance, DEFAULT_PARAMETRES.duree_soutenance_minutes)))
  const repos = Math.max(0, Math.floor(toNumber(params.repos_prof_minutes ?? params.repos_min_prof, DEFAULT_PARAMETRES.repos_prof_minutes)))

  return {
    date_debut: formatDateKey(params.date_debut || params.date_soutenance),
    nombre_jours: nombreJours,
    duree_soutenance_minutes: duree,
    repos_prof_minutes: repos,
    matin_debut: normalizeTimeValue(params.matin_debut || DEFAULT_PARAMETRES.matin_debut),
    matin_fin: normalizeTimeValue(params.matin_fin || DEFAULT_PARAMETRES.matin_fin),
    apres_midi_debut: normalizeTimeValue(params.apres_midi_debut || DEFAULT_PARAMETRES.apres_midi_debut),
    apres_midi_fin: normalizeTimeValue(params.apres_midi_fin || DEFAULT_PARAMETRES.apres_midi_fin)
  }
}

function buildDailySlots(params) {
  const periods = [
    { periode: 'MATIN', start: params.matin_debut, end: params.matin_fin },
    { periode: 'APRES_MIDI', start: params.apres_midi_debut, end: params.apres_midi_fin }
  ]
  const slots = []
  for (const period of periods) {
    const start = timeToMinutes(period.start)
    const end = timeToMinutes(period.end)
    if (end <= start) continue
    let cursor = start
    while (cursor + params.duree_soutenance_minutes <= end) {
      slots.push({
        heure_debut: minutesToTime(cursor),
        heure_fin: minutesToTime(cursor + params.duree_soutenance_minutes),
        periode: period.periode
      })
      cursor += params.duree_soutenance_minutes
    }
  }
  return slots
}

function regenerateCreneaux(state, params) {
  const days = getWorkingDays(params.date_debut, params.nombre_jours)
  const dailySlots = buildDailySlots(params)
  state.creneaux = []
  state.nextIds.creneau = 1

  for (const date of days) {
    for (const slot of dailySlots) {
      state.creneaux.push({
        id_creneau: nextId(state, 'creneau'),
        date_soutenance: date,
        heure_debut: slot.heure_debut,
        heure_fin: slot.heure_fin,
        periode: slot.periode
      })
    }
  }

  return { days, dailySlots, creneaux: state.creneaux }
}

function resetPlanning(state) {
  let count = 0
  state.soutenances.forEach(s => {
    if (s.id_salle || s.id_creneau || s.statut === 'PLANIFIEE') count += 1
    s.id_salle = null
    s.id_creneau = null
    s.statut = 'JURY_AFFECTE'
  })
  return count
}

function getSoutenanceProfessors(state, soutenance) {
  const affectation = state.affectations.find(a => a.id_groupe === soutenance.id_groupe)
  return [
    affectation?.id_encadrant,
    soutenance.id_membre_jury_1,
    soutenance.id_membre_jury_2
  ].filter(Boolean)
}

function creneauMinutes(creneau) {
  return {
    date: formatDateKey(creneau.date_soutenance),
    start: timeToMinutes(creneau.heure_debut),
    end: timeToMinutes(creneau.heure_fin)
  }
}

function respectsProfessorRest(state, soutenance, creneau, planned, reposMinutes) {
  const professors = getSoutenanceProfessors(state, soutenance)
  const candidate = creneauMinutes(creneau)

  for (const existing of planned) {
    const existingCreneau = state.creneaux.find(c => c.id_creneau === existing.id_creneau)
    if (!existingCreneau) continue
    const existingTime = creneauMinutes(existingCreneau)
    if (existingTime.date !== candidate.date) continue

    const existingProfessors = getSoutenanceProfessors(state, existing)
    if (!professors.some(prof => existingProfessors.includes(prof))) continue

    const overlap = candidate.start < existingTime.end && candidate.end > existingTime.start
    if (overlap) return false

    const restAfterExisting = candidate.start - existingTime.end
    const restBeforeExisting = existingTime.start - candidate.end
    if (restAfterExisting >= 0 && restAfterExisting < reposMinutes) return false
    if (restBeforeExisting >= 0 && restBeforeExisting < reposMinutes) return false
  }

  return true
}

function capacityErrorData(totalSoutenances, capacity, params, sallesCount, slotsPerDay) {
  const deficit = totalSoutenances - capacity
  const daysNeeded = slotsPerDay * sallesCount > 0
    ? Math.ceil(totalSoutenances / (slotsPerDay * sallesCount))
    : null
  const roomsNeeded = params.nombre_jours * slotsPerDay > 0
    ? Math.ceil(totalSoutenances / (params.nombre_jours * slotsPerDay))
    : null

  return {
    total_soutenances: totalSoutenances,
    capacite_max: capacity,
    manque: deficit,
    nombre_jours: params.nombre_jours,
    salles_disponibles: sallesCount,
    creneaux_par_jour_par_salle: slotsPerDay,
    recommandations: {
      nombre_jours_minimum: daysNeeded,
      salles_minimum: roomsNeeded,
      message: 'Augmente le nombre de jours, ajoute des salles disponibles, augmente les plages horaires ou reduis la duree d une soutenance.'
    }
  }
}

function genererCreneauxPourDate(date, options = {}) {
  return mutate(state => {
    const params = getPlanningParams(state, { ...options, date_debut: date, nombre_jours: options.nombre_jours || 1 })
    if (!params.date_debut) throw makeError('date_soutenance est obligatoire.')
    const generated = regenerateCreneaux(state, params)
    return {
      date_soutenance_initiale: formatDateKey(date),
      date_soutenance: generated.days[0],
      nombre_jours: params.nombre_jours,
      total_creneaux_crees: generated.creneaux.length,
      creneaux_crees: generated.creneaux
    }
  })
}

function genererPlanningAutomatiquement(options = {}) {
  return mutate(state => {
    const params = getPlanningParams(state, options)
    if (!params.date_debut) throw makeError('La date de debut est obligatoire.')
    const salles = state.salles.filter(s => s.statut === 'DISPONIBLE')
    if (!salles.length) throw makeError('Aucune salle disponible. Ajoute au moins une salle disponible.')

    const generationSoutenances = creerSoutenancesManquantes(state)
    const totalReset = options.reinitialiser !== false ? resetPlanning(state) : 0
    const generated = regenerateCreneaux(state, params)
    const slotsPerDay = generated.dailySlots.length
    const totalToPlan = state.soutenances.filter(s => s.statut === 'JURY_AFFECTE' && !s.id_salle && !s.id_creneau).length
    const capacity = params.nombre_jours * slotsPerDay * salles.length

    if (slotsPerDay === 0) {
      throw makeError('Les horaires choisis ne permettent de creer aucun creneau.', 400, {
        recommandations: 'Verifie que les heures de fin sont apres les heures de debut et que la duree est compatible.'
      })
    }

    if (totalToPlan > capacity) {
      const data = capacityErrorData(totalToPlan, capacity, params, salles.length, slotsPerDay)
      throw makeError(
        `Capacite insuffisante : ${totalToPlan} soutenances a planifier, mais seulement ${capacity} places disponibles.`,
        400,
        data
      )
    }

    state.parametres = {
      ...state.parametres,
      duree_soutenance_minutes: params.duree_soutenance_minutes,
      repos_prof_minutes: params.repos_prof_minutes,
      matin_debut: params.matin_debut,
      matin_fin: params.matin_fin,
      apres_midi_debut: params.apres_midi_debut,
      apres_midi_fin: params.apres_midi_fin,
      nombre_jours: params.nombre_jours
    }

    const soutenancesSansPlanning = state.soutenances
      .filter(s => s.statut === 'JURY_AFFECTE' && !s.id_salle && !s.id_creneau)
      .sort((a, b) => a.id_soutenance - b.id_soutenance)
    const planned = state.soutenances.filter(s => s.statut === 'PLANIFIEE')
    const plannedNow = []
    const notPlanned = []

    for (const soutenance of soutenancesSansPlanning) {
      let found = false

      for (const creneau of state.creneaux) {
        for (const salle of salles) {
          const salleOccupee = planned.some(s => s.id_salle === salle.id_salle && s.id_creneau === creneau.id_creneau)
          if (salleOccupee) continue

          const candidateProfessors = getSoutenanceProfessors(state, soutenance)
          const professorBusy = planned.some(existing => {
            if (existing.id_creneau !== creneau.id_creneau) return false
            const existingProfessors = getSoutenanceProfessors(state, existing)
            return candidateProfessors.some(prof => existingProfessors.includes(prof))
          })
          if (professorBusy) continue

          if (!respectsProfessorRest(state, soutenance, creneau, planned, params.repos_prof_minutes)) continue

          soutenance.id_salle = salle.id_salle
          soutenance.id_creneau = creneau.id_creneau
          soutenance.statut = 'PLANIFIEE'
          planned.push(soutenance)
          plannedNow.push(enrichSoutenancePlanning(state, soutenance))
          found = true
          break
        }
        if (found) break
      }

      if (!found) {
        const groupe = state.groupes.find(g => g.id_groupe === soutenance.id_groupe)
        notPlanned.push({
          id_soutenance: soutenance.id_soutenance,
          id_groupe: soutenance.id_groupe,
          code_groupe: groupe?.code_groupe || null,
          raison: 'Contraintes trop fortes : salle, jury ou repos professeur indisponible dans la periode choisie.'
        })
      }
    }

    return {
      date_debut_demandee: options.date_debut || options.date_soutenance,
      date_debut_effective: generated.days[0] || params.date_debut,
      derniere_date_planifiee: generated.days[generated.days.length - 1] || null,
      nombre_jours: params.nombre_jours,
      horaires: {
        matin: `${params.matin_debut}-${params.matin_fin}`,
        apres_midi: `${params.apres_midi_debut}-${params.apres_midi_fin}`
      },
      duree_soutenance_minutes: params.duree_soutenance_minutes,
      repos_prof_minutes: params.repos_prof_minutes,
      capacite_theorique: capacity,
      creneaux_par_jour_par_salle: slotsPerDay,
      salles_disponibles: salles.length,
      planning_reinitialise: options.reinitialiser !== false,
      total_plannings_reinitialises: totalReset,
      total_soutenances_creees: generationSoutenances.total_soutenances_creees,
      soutenances_creees: generationSoutenances.soutenances_creees,
      groupes_non_traites: generationSoutenances.groupes_non_traites,
      total_soutenances_a_planifier: totalToPlan,
      total_soutenances_planifiees: plannedNow.length,
      soutenances_planifiees: plannedNow,
      soutenances_non_planifiees: notPlanned,
      warning: notPlanned.length > 0 || generationSoutenances.groupes_non_traites.length > 0,
      recommandations: notPlanned.length > 0 || generationSoutenances.groupes_non_traites.length > 0
        ? 'Certaines soutenances n ont pas pu etre planifiees ou certains jurys n ont pas pu etre formes. Augmente les jours, les salles, reduis le repos minimum ou verifie le nombre de professeurs actifs.'
        : null
    }
  })
}

function enrichSoutenancePlanning(state, soutenance) {
  const groupe = state.groupes.find(g => g.id_groupe === soutenance.id_groupe)
  const salle = state.salles.find(s => s.id_salle === soutenance.id_salle)
  const creneau = state.creneaux.find(c => c.id_creneau === soutenance.id_creneau)
  const affectation = state.affectations.find(a => a.id_groupe === soutenance.id_groupe)
  return {
    ...soutenance,
    code_groupe: groupe?.code_groupe || null,
    salle: salle?.nom || null,
    date_soutenance: creneau?.date_soutenance || null,
    heure_debut: creneau?.heure_debut || null,
    heure_fin: creneau?.heure_fin || null,
    id_encadrant: affectation?.id_encadrant || null
  }
}

function updatePlanningSoutenance(id, data) {
  return mutate(state => {
    const soutenance = state.soutenances.find(s => String(s.id_soutenance) === String(id))
    if (!soutenance) return 0
    soutenance.id_salle = Number(data.id_salle)
    soutenance.id_creneau = Number(data.id_creneau)
    soutenance.statut = data.statut || 'PLANIFIEE'
    return 1
  })
}

function deleteSoutenance(id) {
  return mutate(state => {
    const before = state.soutenances.length
    state.soutenances = state.soutenances.filter(s => String(s.id_soutenance) !== String(id))
    return before - state.soutenances.length
  })
}

function verifierPlanningSoutenances() {
  const state = loadState()
  const anomalies = []
  const planned = state.soutenances

  for (const s of planned) {
    const groupe = state.groupes.find(g => g.id_groupe === s.id_groupe)
    const professors = getSoutenanceProfessors(state, s)
    if (!s.id_salle) anomalies.push({ type: 'SALLE_MANQUANTE', gravite: 'ERREUR', id_soutenance: s.id_soutenance, code_groupe: groupe?.code_groupe, message: "Cette soutenance n'a pas de salle affectee." })
    if (!s.id_creneau) anomalies.push({ type: 'CRENEAU_MANQUANT', gravite: 'ERREUR', id_soutenance: s.id_soutenance, code_groupe: groupe?.code_groupe, message: "Cette soutenance n'a pas de creneau affecte." })
    if (s.id_membre_jury_1 === s.id_membre_jury_2) anomalies.push({ type: 'JURY_DUPLIQUE', gravite: 'ERREUR', id_soutenance: s.id_soutenance, code_groupe: groupe?.code_groupe, message: 'Les deux membres du jury sont identiques.' })
    if (professors.length !== new Set(professors).size) anomalies.push({ type: 'JURY_EST_ENCADRANT', gravite: 'ERREUR', id_soutenance: s.id_soutenance, code_groupe: groupe?.code_groupe, message: "Un membre du jury est aussi l'encadrant du groupe." })
  }

  for (let i = 0; i < planned.length; i++) {
    for (let j = i + 1; j < planned.length; j++) {
      const a = planned[i]
      const b = planned[j]
      if (!a.id_creneau || !b.id_creneau) continue
      if (a.id_salle && b.id_salle && a.id_salle === b.id_salle && a.id_creneau === b.id_creneau) {
        anomalies.push({ type: 'SALLE_OCCUPEE', gravite: 'ERREUR', id_soutenance_1: a.id_soutenance, id_soutenance_2: b.id_soutenance, message: 'Une salle est utilisee par deux soutenances au meme creneau.' })
      }
      const profA = getSoutenanceProfessors(state, a)
      const profB = getSoutenanceProfessors(state, b)
      const common = profA.filter(prof => profB.includes(prof))
      if (common.length && a.id_creneau === b.id_creneau) {
        anomalies.push({ type: 'PROFESSEUR_OCCUPE', gravite: 'ERREUR', id_soutenance_1: a.id_soutenance, id_soutenance_2: b.id_soutenance, professeurs_concernes: common, message: 'Un professeur est affecte a deux soutenances dans le meme creneau.' })
      }
    }
  }

  return {
    total_soutenances_verifiees: planned.length,
    total_anomalies: anomalies.length,
    planning_valide: anomalies.length === 0,
    anomalies
  }
}

function getResume() {
  const state = loadState()
  const totalSoutenances = state.soutenances.length
  const planifiees = state.soutenances.filter(s => s.statut === 'PLANIFIEE' && s.id_salle && s.id_creneau).length
  return {
    total_etudiants: state.etudiants.length,
    total_professeurs: state.professeurs.length,
    total_salles: state.salles.length,
    total_groupes: state.groupes.length,
    total_binomes: state.groupes.filter(g => g.taille === 2).length,
    total_monomes: state.groupes.filter(g => g.taille === 1).length,
    total_soutenances: totalSoutenances,
    soutenances_planifiees: planifiees,
    soutenances_non_planifiees: totalSoutenances - planifiees,
    groupes_avec_encadrant: state.affectations.length,
    groupes_sans_encadrant: state.groupes.length - state.affectations.length
  }
}

function getGroupesParFiliere() {
  const state = loadState()
  return state.filieres.map(filiere => {
    const students = state.etudiants.filter(e => e.id_filiere === filiere.id_filiere)
    const studentIds = new Set(students.map(e => e.id_etudiant))
    const groupes = state.groupes.filter(g => g.etudiantIds.some(id => studentIds.has(id)))
    return {
      filiere: filiere.nom,
      code: filiere.code,
      nombre_groupes: groupes.length,
      nombre_etudiants: students.length
    }
  })
}

function getEtudiantsParFiliere() {
  const state = loadState()
  return state.filieres.map(filiere => ({
    filiere: filiere.nom,
    code: filiere.code,
    nombre_etudiants: state.etudiants.filter(e => e.id_filiere === filiere.id_filiere).length
  }))
}

function getChargeEncadrants() {
  const state = loadState()
  const rows = state.professeurs.map(prof => {
    const affectations = state.affectations.filter(a => a.id_encadrant === prof.id_professeur)
    const nombreEtudiants = affectations.reduce((sum, a) => {
      const groupe = state.groupes.find(g => g.id_groupe === a.id_groupe)
      return sum + Number(groupe?.taille || 0)
    }, 0)
    return {
      id_professeur: prof.id_professeur,
      nom: prof.nom,
      prenom: prof.prenom,
      nombre_groupes: affectations.length,
      nombre_etudiants: nombreEtudiants
    }
  }).sort((a, b) => b.nombre_etudiants - a.nombre_etudiants)
  const total = rows.reduce((sum, row) => sum + row.nombre_etudiants, 0)
  const moyenne = rows.length ? Number((total / rows.length).toFixed(1)) : 0
  return { moyenne_generale: moyenne, encadrants: rows.map(row => ({ ...row, moyenne_generale: moyenne })) }
}

function getSoutenancesParProfesseur() {
  const state = loadState()
  return state.professeurs.map(prof => {
    const jury = state.soutenances.filter(s => s.id_membre_jury_1 === prof.id_professeur || s.id_membre_jury_2 === prof.id_professeur).length
    const encadrement = state.affectations.filter(a => a.id_encadrant === prof.id_professeur).length
    return {
      id_professeur: prof.id_professeur,
      nom: prof.nom,
      prenom: prof.prenom,
      nb_participations_jury: jury,
      nb_encadrement: encadrement,
      total_participations: jury + encadrement
    }
  }).sort((a, b) => b.total_participations - a.total_participations)
}

function getLanguesPfe() {
  const state = loadState()
  const total = Math.max(1, state.infoPfe.length)
  const map = new Map()
  state.infoPfe.forEach(info => map.set(info.langue_code, (map.get(info.langue_code) || 0) + 1))
  return Array.from(map.entries()).map(([langue, count]) => ({
    langue,
    nombre_sujets: count,
    pourcentage: Number(((count * 100) / total).toFixed(1))
  }))
}

function getAnomalies() {
  const verification = verifierPlanningSoutenances()
  const state = loadState()
  const anomalies = [...verification.anomalies]
  const groupsWithEncadrant = new Set(state.affectations.map(a => a.id_groupe))
  const groupsWithInfo = new Set(state.infoPfe.map(i => i.id_groupe))

  state.groupes.forEach(g => {
    if (!groupsWithEncadrant.has(g.id_groupe)) anomalies.push({ type: 'sans_encadrant', gravite: 'majeure', message: `Groupe ${g.code_groupe} n'a pas d'encadrant affecte` })
    if (!groupsWithInfo.has(g.id_groupe)) anomalies.push({ type: 'sans_sujet', gravite: 'majeure', message: `Groupe ${g.code_groupe} n'a pas de sujet PFE` })
  })

  return {
    total: anomalies.length,
    critique: anomalies.filter(a => a.gravite === 'ERREUR' || a.gravite === 'critique').length,
    majeure: anomalies.filter(a => a.gravite === 'majeure').length,
    anomalies
  }
}

function getDonneesAffectations() {
  const state = loadState()
  return state.affectations.map(a => {
    const groupe = state.groupes.find(g => g.id_groupe === a.id_groupe)
    const enc = state.professeurs.find(p => p.id_professeur === a.id_encadrant)
    const info = state.infoPfe.find(i => i.id_groupe === a.id_groupe)
    const students = groupe ? getGroupStudents(state, groupe) : []
    return {
      id_groupe: groupe?.id_groupe,
      code_groupe: groupe?.code_groupe,
      taille: groupe?.taille,
      filiere: students[0]?.nom_filiere || students[0]?.code_filiere,
      intitule_rapport: info?.intitule_rapport || '',
      langue_code: info?.langue_code || '',
      encadrant: {
        id: enc?.id_professeur,
        nom: enc?.nom,
        prenom: enc?.prenom,
        specialite: enc?.specialite
      },
      etudiants: students
    }
  })
}

function getDonneesPlanning() {
  const state = loadState()
  return state.soutenances
    .filter(s => s.statut === 'PLANIFIEE')
    .map(s => {
      const groupe = state.groupes.find(g => g.id_groupe === s.id_groupe)
      const salle = state.salles.find(item => item.id_salle === s.id_salle)
      const creneau = state.creneaux.find(item => item.id_creneau === s.id_creneau)
      const affectation = state.affectations.find(a => a.id_groupe === s.id_groupe)
      const enc = state.professeurs.find(p => p.id_professeur === affectation?.id_encadrant)
      const j1 = state.professeurs.find(p => p.id_professeur === s.id_membre_jury_1)
      const j2 = state.professeurs.find(p => p.id_professeur === s.id_membre_jury_2)
      const info = state.infoPfe.find(i => i.id_groupe === s.id_groupe)
      const etudiants = groupe ? getGroupStudents(state, groupe) : []
      return {
        id_soutenance: s.id_soutenance,
        code_groupe: groupe?.code_groupe,
        taille_groupe: groupe?.taille,
        salle: salle?.nom,
        capacite_salle: salle?.capacite,
        date_soutenance: creneau?.date_soutenance,
        heure_debut: creneau?.heure_debut,
        heure_fin: creneau?.heure_fin,
        periode: creneau?.periode,
        sujet: info?.intitule_rapport || '',
        langue_code: info?.langue_code || '',
        id_encadrant: enc?.id_professeur,
        nom_encadrant: enc?.nom,
        prenom_encadrant: enc?.prenom,
        id_jury_1: j1?.id_professeur,
        nom_jury_1: j1?.nom,
        prenom_jury_1: j1?.prenom,
        id_jury_2: j2?.id_professeur,
        nom_jury_2: j2?.nom,
        prenom_jury_2: j2?.prenom,
        etudiants
      }
    })
    .sort((a, b) => `${a.date_soutenance} ${a.heure_debut}`.localeCompare(`${b.date_soutenance} ${b.heure_debut}`))
}

function getDonneesPVs() {
  const pvs = []
  getDonneesPlanning().forEach(s => {
    ;(s.etudiants || []).forEach(etudiant => {
      pvs.push({
        ref_pv: `PV-${s.code_groupe}-${etudiant.code_etudiant || etudiant.id_etudiant}`,
        etudiant: {
          code: etudiant.code_etudiant,
          nom: etudiant.nom,
          prenom: etudiant.prenom,
          filiere: etudiant.nom_filiere || etudiant.code_filiere
        },
        groupe: s.code_groupe,
        sujet: s.sujet,
        langue: s.langue_code,
        salle: s.salle,
        date: s.date_soutenance,
        heure_debut: s.heure_debut,
        heure_fin: s.heure_fin,
        encadrant: { nom: s.nom_encadrant, prenom: s.prenom_encadrant },
        jury_1: { nom: s.nom_jury_1, prenom: s.prenom_jury_1 },
        jury_2: { nom: s.nom_jury_2, prenom: s.prenom_jury_2 }
      })
    })
  })
  return pvs
}

function getDonneesPVsParEncadrant() {
  const map = new Map()
  getDonneesPVs().forEach(pv => {
    const key = `${pv.encadrant.nom || ''} ${pv.encadrant.prenom || ''}`.trim() || 'Sans encadrant'
    if (!map.has(key)) map.set(key, { encadrant: pv.encadrant, pvs: [] })
    map.get(key).pvs.push(pv)
  })
  return Array.from(map.values())
}

module.exports = {
  makeError,
  normalizeText,
  normalizeKey,
  normalizeLangueCode,
  loadState,
  resetState,
  importWorkbookData,
  getEtudiants,
  createEtudiant,
  deleteEtudiant,
  resetAllEtudiants,
  getProfesseurs,
  createProfesseur,
  deleteProfesseur,
  resetAllProfesseurs,
  getSalles,
  createSalle,
  deleteSalle,
  getFilieres,
  createFiliere,
  getEtudiantsDisponibles,
  getAllGroupes,
  getGroupeById,
  createBinome,
  genererMonomes,
  deleteGroupe,
  genererAffectationEncadrants,
  getAffectationsEncadrement,
  getAllInfoPfe,
  getGroupesSansInfoPfe,
  createInfoPfe,
  updateInfoPfe,
  deleteInfoPfe,
  getDiagnosticSoutenances,
  getAllSoutenances,
  getSoutenanceById,
  genererSoutenancesAutomatiquement,
  genererCreneauxPourDate,
  genererPlanningAutomatiquement,
  updatePlanningSoutenance,
  deleteSoutenance,
  verifierPlanningSoutenances,
  getResume,
  getGroupesParFiliere,
  getEtudiantsParFiliere,
  getChargeEncadrants,
  getSoutenancesParProfesseur,
  getLanguesPfe,
  getAnomalies,
  getDonneesAffectations,
  getDonneesPlanning,
  getDonneesPVs,
  getDonneesPVsParEncadrant
}
