const store = require('./excelStore')

module.exports = {
  getResume: store.getResume,
  getDonneesAffectations: store.getDonneesAffectations,
  getDonneesPlanning: store.getDonneesPlanning,
  getDonneesPVs: store.getDonneesPVs,
  getDonneesPVsParEncadrant: store.getDonneesPVsParEncadrant
}
