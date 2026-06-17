const store = require('./excelStore')

module.exports = {
  getEtudiantsDisponibles: store.getEtudiantsDisponibles,
  getAllGroupes: store.getAllGroupes,
  getGroupeById: store.getGroupeById,
  createBinome: store.createBinome,
  genererMonomes: store.genererMonomes,
  deleteGroupe: store.deleteGroupe
}
