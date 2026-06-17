const store = require('./excelStore')

module.exports = {
  getResume: store.getResume,
  getGroupesParFiliere: store.getGroupesParFiliere,
  getEtudiantsParFiliere: store.getEtudiantsParFiliere,
  getChargeEncadrants: store.getChargeEncadrants,
  getSoutenancesParProfesseur: store.getSoutenancesParProfesseur,
  getLanguesPfe: store.getLanguesPfe,
  getAnomalies: store.getAnomalies
}
