const xlsx = require('xlsx')
const excelStore = require('./excelStore')

function isEmptyValue(value) {
  return value === null || value === undefined || String(value).trim() === ''
}

function normalizeColumnName(value) {
  if (isEmptyValue(value)) return ''
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
}

function normalizeSheetName(value) {
  return normalizeColumnName(value).replace(/[^a-z0-9]/g, '')
}

const SHEET_ALIASES = {
  etudiants: ['etudiants', 'etudiant', 'students', 'student', 'eleves', 'eleveingenieur', 'elevesingenieurs'],
  professeurs: ['professeurs', 'professeur', 'enseignants', 'enseignant', 'encadrants', 'encadrant', 'profs', 'teachers'],
  salles: ['salles', 'salle', 'rooms', 'room', 'locaux'],
  filieres: ['filieres', 'filiere', 'formations', 'formation', 'departements', 'departement'],
  infoPfe: ['infopfe', 'infos pfe', 'pfe', 'sujets', 'sujet', 'projets', 'projet', 'rapports'],
  groupes: ['groupes', 'groupe', 'binomes', 'binome', 'monomes', 'monome'],
  parametres: ['parametres', 'parametre', 'planning', 'horaires', 'configuration', 'config']
}

function detectSheetType(sheetName) {
  const normalized = normalizeSheetName(sheetName)
  for (const [type, aliases] of Object.entries(SHEET_ALIASES)) {
    if (aliases.some(alias => normalized === normalizeSheetName(alias))) return type
  }
  return 'ignoree'
}

function findHeaderRowIndex(sheetRows) {
  let bestIndex = 0
  let bestScore = -1
  const keywords = [
    'nom', 'prenom', 'etudiant', 'professeur', 'enseignant', 'email',
    'filiere', 'code', 'salle', 'capacite', 'langue', 'sujet',
    'intitule', 'rapport', 'groupe', 'heure', 'date', 'duree'
  ]

  for (let i = 0; i < Math.min(sheetRows.length, 10); i++) {
    const row = sheetRows[i] || []
    let score = 0
    row.forEach(cell => {
      const normalized = normalizeColumnName(cell)
      if (!normalized) return
      keywords.forEach(keyword => {
        if (normalized.includes(keyword)) score += 1
      })
    })
    if (score > bestScore) {
      bestScore = score
      bestIndex = i
    }
  }
  return bestIndex
}

function buildRowsFromMatrix(sheetRows, headerRowIndex) {
  const headerRow = sheetRows[headerRowIndex] || []
  const previousHeaderRow = sheetRows[headerRowIndex - 1] || []
  const columns = headerRow.map((header, index) => {
    if (!isEmptyValue(header)) return String(header).trim()
    if (!isEmptyValue(previousHeaderRow[index])) return String(previousHeaderRow[index]).trim()
    return `colonne_${index + 1}`
  })

  const rows = []
  for (let i = headerRowIndex + 1; i < sheetRows.length; i++) {
    const line = sheetRows[i] || []
    if (line.every(cell => isEmptyValue(cell))) continue
    const rowObject = {}
    columns.forEach((column, index) => {
      rowObject[column] = isEmptyValue(line[index]) ? null : line[index]
    })
    rowObject.__numero_ligne_excel = i + 1
    rows.push(rowObject)
  }

  return { columns, rows }
}

function readWorkbookSheets(filePath) {
  const workbook = xlsx.readFile(filePath)
  if (!workbook.SheetNames.length) throw new Error('Le fichier Excel ne contient aucune feuille.')

  return workbook.SheetNames.map(sheetName => {
    const worksheet = workbook.Sheets[sheetName]
    const matrix = xlsx.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: null,
      raw: false
    })
    const headerRowIndex = findHeaderRowIndex(matrix)
    const { columns, rows } = buildRowsFromMatrix(matrix, headerRowIndex)
    return {
      sheetName,
      type: detectSheetType(sheetName),
      headerRowNumber: headerRowIndex + 1,
      columns,
      normalizedColumns: columns.map(column => normalizeColumnName(column)),
      rows
    }
  })
}

async function readExcelFile(filePath) {
  const sheets = readWorkbookSheets(filePath)
  const first = sheets[0]
  return {
    sheetName: first.sheetName,
    headerRowNumber: first.headerRowNumber,
    columns: first.columns,
    normalizedColumns: first.normalizedColumns,
    rows: first.rows,
    sheets: sheets.map(sheet => ({
      sheetName: sheet.sheetName,
      type: sheet.type,
      headerRowNumber: sheet.headerRowNumber,
      columns: sheet.columns,
      totalRows: sheet.rows.length
    }))
  }
}

function findMatchingColumn(columns, possibleNames) {
  const normalizedColumns = columns.map(column => ({
    original: column,
    normalized: normalizeColumnName(column)
  }))

  for (const possibleName of possibleNames) {
    const wanted = normalizeColumnName(possibleName)
    const exact = normalizedColumns.find(column => column.normalized === wanted)
    if (exact) return exact.original
  }

  for (const possibleName of possibleNames) {
    const wanted = normalizeColumnName(possibleName)
    if (wanted.length <= 2) continue
    const partial = normalizedColumns.find(column => column.normalized.includes(wanted))
    if (partial) return partial.original
  }

  return null
}

function getValue(row, column) {
  if (!column) return null
  const value = row[column]
  if (isEmptyValue(value)) return null
  return String(value).trim()
}

function splitFullName(fullName) {
  const value = String(fullName || '').trim().replace(/\s+/g, ' ')
  if (!value) return { nom: null, prenom: null }
  const tokens = value.split(' ')
  if (tokens.length === 1) return { nom: tokens[0], prenom: null }

  const upperTokens = []
  const restTokens = []
  let passedUpperPart = false
  tokens.forEach(token => {
    const letters = token.replace(/[^A-Za-z]/g, '')
    const looksLikeLastName = letters.length > 1 && letters === letters.toUpperCase()
    if (!passedUpperPart && looksLikeLastName) upperTokens.push(token)
    else {
      passedUpperPart = true
      restTokens.push(token)
    }
  })

  if (upperTokens.length && restTokens.length) {
    return { nom: upperTokens.join(' '), prenom: restTokens.join(' ') }
  }
  return { nom: tokens.slice(0, -1).join(' '), prenom: tokens[tokens.length - 1] }
}

function personIdentity(row, columns, fullNames) {
  let nom = getValue(row, columns.nom)
  let prenom = getValue(row, columns.prenom)
  const fullColumn = fullNames.find(column => column)

  if ((!nom || !prenom || columns.nom === columns.prenom) && fullColumn) {
    const extracted = splitFullName(getValue(row, fullColumn))
    nom = extracted.nom
    prenom = extracted.prenom
  }

  return {
    nom: nom ? String(nom).trim() : null,
    prenom: prenom ? String(prenom).trim() : null
  }
}

function parseFilieres(sheet) {
  const columns = {
    code: findMatchingColumn(sheet.columns, ['code', 'code filiere', 'sigle', 'abreviation']),
    nom: findMatchingColumn(sheet.columns, ['nom', 'nom filiere', 'filiere', 'formation', 'intitule'])
  }
  return sheet.rows.map(row => ({
    code: getValue(row, columns.code),
    nom: getValue(row, columns.nom) || getValue(row, columns.code)
  })).filter(row => row.code || row.nom)
}

function parseEtudiants(sheet) {
  const columns = {
    code_etudiant: findMatchingColumn(sheet.columns, ['code etudiant', 'code', 'cne', 'apogee', 'numero apogee', 'massar', 'id etudiant']),
    nom: findMatchingColumn(sheet.columns, ['nom', 'nom etudiant', 'lastname']),
    prenom: findMatchingColumn(sheet.columns, ['prenom', 'prenom etudiant', 'firstname']),
    nom_prenom: findMatchingColumn(sheet.columns, ['nom prenom', 'nom complet', 'etudiant', 'eleve ingenieur', 'student name']),
    email_personnel: findMatchingColumn(sheet.columns, ['email personnel', 'mail personnel', 'email perso', 'mail perso']),
    email_academique: findMatchingColumn(sheet.columns, ['email academique', 'mail academique', 'email institutionnel']),
    filiere: findMatchingColumn(sheet.columns, ['filiere', 'formation', 'parcours', 'specialite']),
    code_filiere: findMatchingColumn(sheet.columns, ['code filiere', 'code_filiere', 'code formation', 'code parcours']),
    nom_filiere: findMatchingColumn(sheet.columns, ['nom filiere', 'nom_filiere', 'libelle filiere', 'formation complete'])
  }

  return sheet.rows.map(row => {
    const identity = personIdentity(row, columns, [columns.nom_prenom])
    const filiere = getValue(row, columns.filiere)
    const codeFiliere = getValue(row, columns.code_filiere) || filiere
    const nomFiliere = getValue(row, columns.nom_filiere) || filiere || codeFiliere
    return {
      code_etudiant: getValue(row, columns.code_etudiant),
      nom: identity.nom,
      prenom: identity.prenom,
      email_personnel: getValue(row, columns.email_personnel),
      email_academique: getValue(row, columns.email_academique),
      filiere: codeFiliere,
      code_filiere: codeFiliere,
      nom_filiere: nomFiliere,
      statut: 'ACTIF',
      __ligne: row.__numero_ligne_excel
    }
  }).filter(row => row.nom || row.prenom || row.code_etudiant)
}

function parseProfesseurs(sheet) {
  const columns = {
    nom: findMatchingColumn(sheet.columns, ['nom', 'nom professeur', 'nom enseignant', 'lastname']),
    prenom: findMatchingColumn(sheet.columns, ['prenom', 'prenom professeur', 'prenom enseignant', 'firstname']),
    nom_prenom: findMatchingColumn(sheet.columns, ['nom prenom', 'nom complet', 'professeur', 'enseignant', 'encadrant']),
    specialite: findMatchingColumn(sheet.columns, ['specialite', 'discipline', 'departement', 'matiere']),
    langue_code: findMatchingColumn(sheet.columns, ['langue', 'language', 'fr en', 'francais anglais']),
    statut: findMatchingColumn(sheet.columns, ['statut', 'etat'])
  }

  return sheet.rows.map(row => {
    const identity = personIdentity(row, columns, [columns.nom_prenom])
    return {
      nom: identity.nom,
      prenom: identity.prenom,
      specialite: getValue(row, columns.specialite),
      langue_code: getValue(row, columns.langue_code),
      statut: getValue(row, columns.statut) || 'ACTIF',
      __ligne: row.__numero_ligne_excel
    }
  }).filter(row => row.nom || row.prenom)
}

function parseSalles(sheet) {
  const columns = {
    nom: findMatchingColumn(sheet.columns, ['nom', 'nom salle', 'salle', 'room']),
    capacite: findMatchingColumn(sheet.columns, ['capacite', 'capacite salle', 'places', 'capacity']),
    statut: findMatchingColumn(sheet.columns, ['statut', 'etat', 'disponibilite'])
  }

  return sheet.rows.map(row => ({
    nom: getValue(row, columns.nom),
    capacite: getValue(row, columns.capacite),
    statut: getValue(row, columns.statut) || 'DISPONIBLE',
    __ligne: row.__numero_ligne_excel
  })).filter(row => row.nom)
}

function parseInfoPfe(sheet) {
  const columns = {
    id_groupe: findMatchingColumn(sheet.columns, ['id groupe', 'id_groupe', 'groupe id']),
    code_groupe: findMatchingColumn(sheet.columns, ['code groupe', 'code_groupe', 'groupe', 'numero groupe']),
    code_etudiant: findMatchingColumn(sheet.columns, ['code etudiant', 'code', 'cne', 'apogee', 'massar']),
    code_etudiant_1: findMatchingColumn(sheet.columns, ['code etudiant 1', 'code_etudiant_1', 'etudiant 1', 'cne 1', 'apogee 1', 'massar 1']),
    code_etudiant_2: findMatchingColumn(sheet.columns, ['code etudiant 2', 'code_etudiant_2', 'etudiant 2', 'cne 2', 'apogee 2', 'massar 2']),
    nom: findMatchingColumn(sheet.columns, ['nom', 'nom etudiant', 'lastname']),
    prenom: findMatchingColumn(sheet.columns, ['prenom', 'prenom etudiant', 'firstname']),
    nom_prenom: findMatchingColumn(sheet.columns, ['nom prenom', 'nom complet', 'etudiant', 'student name']),
    langue_code: findMatchingColumn(sheet.columns, ['langue', 'langue pfe', 'language']),
    intitule_rapport: findMatchingColumn(sheet.columns, ['intitule rapport', 'intitule pfe', 'titre', 'sujet', 'theme', 'projet pfe']),
    description: findMatchingColumn(sheet.columns, ['description', 'resume', 'abstract', 'details', 'remarque'])
  }

  return sheet.rows.map(row => {
    const identity = personIdentity(row, columns, [columns.nom_prenom])
    return {
      id_groupe: getValue(row, columns.id_groupe),
      code_groupe: getValue(row, columns.code_groupe),
      code_etudiant: getValue(row, columns.code_etudiant),
      code_etudiant_1: getValue(row, columns.code_etudiant_1),
      code_etudiant_2: getValue(row, columns.code_etudiant_2),
      nom: identity.nom,
      prenom: identity.prenom,
      langue_code: getValue(row, columns.langue_code),
      intitule_rapport: getValue(row, columns.intitule_rapport),
      description: getValue(row, columns.description),
      __ligne: row.__numero_ligne_excel
    }
  }).filter(row => row.intitule_rapport || row.code_groupe || row.code_etudiant || row.nom)
}

function parseGroupes(sheet) {
  const columns = {
    code_groupe: findMatchingColumn(sheet.columns, ['code groupe', 'code_groupe', 'groupe']),
    code_etudiant_1: findMatchingColumn(sheet.columns, ['code etudiant 1', 'etudiant 1', 'student 1']),
    code_etudiant_2: findMatchingColumn(sheet.columns, ['code etudiant 2', 'etudiant 2', 'student 2']),
    code_etudiant: findMatchingColumn(sheet.columns, ['code etudiant', 'code', 'cne', 'apogee'])
  }

  return sheet.rows.map(row => ({
    code_groupe: getValue(row, columns.code_groupe),
    code_etudiant_1: getValue(row, columns.code_etudiant_1),
    code_etudiant_2: getValue(row, columns.code_etudiant_2),
    code_etudiant: getValue(row, columns.code_etudiant),
    __ligne: row.__numero_ligne_excel
  })).filter(row => row.code_groupe || row.code_etudiant || row.code_etudiant_1 || row.code_etudiant_2)
}

function parseParametres(sheet) {
  const columns = {
    cle: findMatchingColumn(sheet.columns, ['cle', 'parametre', 'nom', 'key']),
    valeur: findMatchingColumn(sheet.columns, ['valeur', 'value'])
  }
  const params = {}
  sheet.rows.forEach(row => {
    const key = getValue(row, columns.cle)
    const value = getValue(row, columns.valeur)
    if (key && value !== null) params[normalizeColumnName(key).replace(/\s+/g, '_')] = value
  })
  return params
}

function buildWorkbookPayload(filePath) {
  const sheets = readWorkbookSheets(filePath)
  const payload = {
    sourceWorkbook: filePath,
    filieres: [],
    etudiants: [],
    professeurs: [],
    salles: [],
    infoPfe: [],
    groupes: [],
    parametres: {},
    report: {
      sheets: [],
      ignoredSheets: [],
      warnings: []
    }
  }

  for (const sheet of sheets) {
    payload.report.sheets.push({
      sheetName: sheet.sheetName,
      type: sheet.type,
      totalRows: sheet.rows.length,
      columns: sheet.columns
    })

    if (sheet.type === 'filieres') payload.filieres.push(...parseFilieres(sheet))
    else if (sheet.type === 'etudiants') payload.etudiants.push(...parseEtudiants(sheet))
    else if (sheet.type === 'professeurs') payload.professeurs.push(...parseProfesseurs(sheet))
    else if (sheet.type === 'salles') payload.salles.push(...parseSalles(sheet))
    else if (sheet.type === 'infoPfe') payload.infoPfe.push(...parseInfoPfe(sheet))
    else if (sheet.type === 'groupes') payload.groupes.push(...parseGroupes(sheet))
    else if (sheet.type === 'parametres') payload.parametres = { ...payload.parametres, ...parseParametres(sheet) }
    else payload.report.ignoredSheets.push(sheet.sheetName)
  }

  if (!payload.etudiants.length) payload.report.warnings.push('Aucune feuille etudiants reconnue par nom de feuille.')
  if (!payload.professeurs.length) payload.report.warnings.push('Aucune feuille professeurs reconnue par nom de feuille.')
  if (!payload.salles.length) payload.report.warnings.push('Aucune feuille salles reconnue par nom de feuille.')

  return payload
}

async function importWorkbookFromExcel(filePath) {
  const payload = buildWorkbookPayload(filePath)
  return excelStore.importWorkbookData(payload)
}

async function importProfesseursFromExcel(filePath) {
  const sheets = readWorkbookSheets(filePath)
  const first = sheets[0]
  return excelStore.importWorkbookData({
    replaceAll: false,
    sourceWorkbook: filePath,
    professeurs: parseProfesseurs(first),
    report: { sheets: [{ sheetName: first.sheetName, type: 'professeurs', totalRows: first.rows.length }], warnings: ['Import partiel : professeurs uniquement.'] }
  })
}

async function importEtudiantsFromExcel(filePath, code_filiere) {
  const sheets = readWorkbookSheets(filePath)
  const first = sheets[0]
  const etudiants = parseEtudiants(first).map(row => ({
    ...row,
    filiere: row.filiere || code_filiere,
    code_filiere: row.code_filiere || code_filiere,
    nom_filiere: row.nom_filiere || code_filiere
  }))
  return excelStore.importWorkbookData({
    replaceAll: false,
    sourceWorkbook: filePath,
    etudiants,
    report: { sheets: [{ sheetName: first.sheetName, type: 'etudiants', totalRows: first.rows.length }], warnings: ['Import partiel : etudiants uniquement.'] }
  })
}

async function importInfoPfeFromExcel(filePath) {
  const sheets = readWorkbookSheets(filePath)
  const first = sheets[0]
  return excelStore.importWorkbookData({
    replaceAll: false,
    sourceWorkbook: filePath,
    infoPfe: parseInfoPfe(first),
    report: { sheets: [{ sheetName: first.sheetName, type: 'infoPfe', totalRows: first.rows.length }], warnings: ['Import partiel : infos PFE uniquement.'] }
  })
}

module.exports = {
  normalizeColumnName,
  readExcelFile,
  importWorkbookFromExcel,
  importProfesseursFromExcel,
  importEtudiantsFromExcel,
  importInfoPfeFromExcel
}
