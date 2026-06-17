const store = require('../services/excelStore')

const testServer = (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Backend is working successfully',
    mode: 'EXCEL_ONLY'
  })
}

const testdatabase = async (req, res) => {
  try {
    const state = store.loadState()
    res.status(200).json({
      success: true,
      message: 'Excel-only local store works successfully',
      mode: state.meta.mode,
      sourceWorkbook: state.meta.sourceWorkbook,
      totals: {
        etudiants: state.etudiants.length,
        professeurs: state.professeurs.length,
        salles: state.salles.length,
        filieres: state.filieres.length
      }
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Excel-only local store failed',
      error: error.message
    })
  }
}

module.exports = {
  testServer,
  testdatabase
}
