const store = require('./excelStore')

async function getEncadrantByGroupe(id_groupe) {
  const affectation = store.getAffectationsEncadrement()
    .find(row => String(row.id_groupe) === String(id_groupe))
  return affectation ? { id_encadrant: affectation.id_encadrant } : null
}

async function getProfesseursPourJury() {
  return store.getProfesseurs()
}

async function getChargeJuryProfesseurs() {
  const soutenances = store.getAllSoutenances()
  const counts = new Map()
  soutenances.forEach(s => {
    if (s.id_membre_jury_1) counts.set(s.id_membre_jury_1, (counts.get(s.id_membre_jury_1) || 0) + 1)
    if (s.id_membre_jury_2) counts.set(s.id_membre_jury_2, (counts.get(s.id_membre_jury_2) || 0) + 1)
  })
  return Array.from(counts.entries()).map(([id_professeur, nombre_jury]) => ({ id_professeur, nombre_jury }))
}

async function getSoutenancesSansPlanning() {
  return store.getAllSoutenances().filter(s => s.statut === 'JURY_AFFECTE' && !s.id_salle && !s.id_creneau)
}

async function getSallesDisponibles() {
  return store.getSalles().filter(s => s.statut === 'DISPONIBLE')
}

async function getCreneauxDisponibles() {
  return store.loadState().creneaux
}

async function getCreneauxPourDate(date_soutenance) {
  return store.loadState().creneaux.filter(c => String(c.date_soutenance).slice(0, 10) === String(date_soutenance).slice(0, 10))
}

async function getSoutenancesPlanifiees() {
  return store.getAllSoutenances().filter(s => s.statut === 'PLANIFIEE')
}

async function getSoutenancesPourVerification() {
  return store.getAllSoutenances()
}

async function getParametresPlanification() {
  return store.loadState().parametres
}

async function resetPlanningSoutenances() {
  const result = store.genererPlanningAutomatiquement({ date_debut: new Date().toISOString().slice(0, 10), nombre_jours: 1, reinitialiser: true })
  return result.total_plannings_reinitialises || 0
}

async function createSoutenance() {
  throw new Error('La creation manuelle de soutenance n est pas exposee en mode Excel-only. Utilise la generation automatique.')
}

module.exports = {
  getAllSoutenances: store.getAllSoutenances,
  getDiagnosticSoutenances: store.getDiagnosticSoutenances,
  getSoutenanceById: store.getSoutenanceById,
  getEncadrantByGroupe,
  getGroupesPretsPourSoutenance: () => store.getDiagnosticSoutenances(),
  getProfesseursPourJury,
  getChargeJuryProfesseurs,
  genererSoutenancesAutomatiquement: store.genererSoutenancesAutomatiquement,
  getSoutenancesSansPlanning,
  getSallesDisponibles,
  getCreneauxDisponibles,
  getCreneauxPourDate,
  getSoutenancesPlanifiees,
  getSoutenancesPourVerification,
  getParametresPlanification,
  genererCreneauxPourDate: store.genererCreneauxPourDate,
  genererPlanningAutomatiquement: store.genererPlanningAutomatiquement,
  resetPlanningSoutenances,
  verifierPlanningSoutenances: store.verifierPlanningSoutenances,
  createSoutenance,
  updatePlanningSoutenance: store.updatePlanningSoutenance,
  deleteSoutenance: store.deleteSoutenance
}
