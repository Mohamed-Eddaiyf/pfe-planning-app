async function tableExists(connection, tableName) {
  const [rows] = await connection.query(
    `SELECT TABLE_NAME AS table_name
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
     LIMIT 1`,
    [tableName]
  )

  return rows.length > 0
}

async function getColumns(connection, tableName) {
  const [rows] = await connection.query(
    `SELECT COLUMN_NAME AS column_name
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?`,
    [tableName]
  )

  return new Set(rows.map(row => row.column_name))
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
}

function normalizeLangueCode(value) {
  const normalized = normalizeText(value).toUpperCase()

  if (!normalized) return 'FR'

  if (['FR', 'FRA', 'FRANCAIS', 'FRENCH'].includes(normalized)) return 'FR'
  if (['EN', 'ENG', 'ANGLAIS', 'ENGLISH'].includes(normalized)) return 'EN'
  if (['AR', 'ARA', 'ARABE', 'ARABIC'].includes(normalized)) return 'AR'

  if (normalized.includes('ANGL')) return 'EN'
  if (normalized.includes('ENGL')) return 'EN'
  if (normalized.includes('ARAB')) return 'AR'
  if (normalized.includes('FRAN')) return 'FR'

  return 'FR'
}

async function ensureLanguesExist(connection) {
  const exists = await tableExists(connection, 'langue')

  if (!exists) {
    return {
      skipped: true,
      reason: "La table langue n'existe pas dans ce schema."
    }
  }

  const columns = await getColumns(connection, 'langue')

  if (!columns.has('code')) {
    return {
      skipped: true,
      reason: "La table langue existe, mais la colonne code est introuvable."
    }
  }

  const hasLibelle = columns.has('libelle')

  const langues = [
    { code: 'FR', libelle: 'Francais' },
    { code: 'EN', libelle: 'Anglais' },
    { code: 'AR', libelle: 'Arabe' }
  ]

  for (const langue of langues) {
    const [existingRows] = await connection.query(
      `SELECT code FROM langue WHERE code = ? LIMIT 1`,
      [langue.code]
    )

    if (existingRows.length > 0) {
      if (hasLibelle) {
        await connection.query(
          `UPDATE langue SET libelle = ? WHERE code = ?`,
          [langue.libelle, langue.code]
        )
      }
      continue
    }

    if (hasLibelle) {
      await connection.query(
        `INSERT INTO langue (code, libelle) VALUES (?, ?)`,
        [langue.code, langue.libelle]
      )
    } else {
      await connection.query(
        `INSERT INTO langue (code) VALUES (?)`,
        [langue.code]
      )
    }
  }

  return {
    skipped: false,
    langues: langues.map(langue => langue.code)
  }
}

async function ensureFilieresExist(connection) {
  const exists = await tableExists(connection, 'filiere')
  if (!exists) return { skipped: true }

  const columns = await getColumns(connection, 'filiere')
  if (!columns.has('code') || !columns.has('nom')) return { skipped: true }

  const filieres = [
    { code: 'ID', nom: 'Ingenierie des Donnees' },
    { code: 'TDIA', nom: 'Transformation Digitale et Intelligence Artificielle' }
  ]

  for (const filiere of filieres) {
    const [existingRows] = await connection.query(
      `SELECT code FROM filiere WHERE code = ? LIMIT 1`,
      [filiere.code]
    )

    if (existingRows.length === 0) {
      await connection.query(
        `INSERT INTO filiere (code, nom) VALUES (?, ?)`,
        [filiere.code, filiere.nom]
      )
    }
  }

  return { skipped: false, filieres: filieres.map(filiere => filiere.code) }
}

async function ensureParametresPlanificationExist(connection) {
  const exists = await tableExists(connection, 'parametre_planification')
  if (!exists) return { skipped: true }

  const columns = await getColumns(connection, 'parametre_planification')
  if (!columns.has('cle') || !columns.has('valeur')) return { skipped: true }

  const params = [
    ['heure_matin_debut', '09:00'],
    ['heure_matin_fin', '12:00'],
    ['heure_apres_midi_debut', '14:00'],
    ['heure_apres_midi_fin', '18:00'],
    ['duree_soutenance_minutes', '60'],
    ['repos_prof_minutes', '60'],
    ['max_soutenances_par_jour', '20']
  ]

  for (const [cle, valeur] of params) {
    const [existingRows] = await connection.query(
      `SELECT cle FROM parametre_planification WHERE cle = ? LIMIT 1`,
      [cle]
    )

    if (existingRows.length === 0) {
      await connection.query(
        `INSERT INTO parametre_planification (cle, valeur) VALUES (?, ?)`,
        [cle, valeur]
      )
    }
  }

  return { skipped: false, parametres: params.map(([cle]) => cle) }
}

async function ensureReferenceData(connection) {
  const langues = await ensureLanguesExist(connection)
  const filieres = await ensureFilieresExist(connection)
  const parametres = await ensureParametresPlanificationExist(connection)

  return { langues, filieres, parametres }
}

module.exports = {
  tableExists,
  getColumns,
  normalizeLangueCode,
  ensureLanguesExist,
  ensureFilieresExist,
  ensureParametresPlanificationExist,
  ensureReferenceData
}
