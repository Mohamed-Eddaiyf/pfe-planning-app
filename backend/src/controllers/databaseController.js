const store = require('../services/excelStore')

async function resetDatabase(req, res) {
  try {
    const state = store.resetState()
    res.status(200).json({
      success: true,
      message: 'Donnees locales Excel-only reinitialisees.',
      mode: state.meta.mode,
      tables_reinitialisees: [
        { table: 'etudiants', lignes_supprimees: 0 },
        { table: 'professeurs', lignes_supprimees: 0 },
        { table: 'salles', lignes_supprimees: 0 },
        { table: 'groupes', lignes_supprimees: 0 },
        { table: 'soutenances', lignes_supprimees: 0 }
      ]
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la reinitialisation des donnees locales.',
      error: error.message
    })
  }
}

module.exports = {
  resetDatabase
}
