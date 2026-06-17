const store = require('../services/excelStore')

const getAllFilieres = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      message: 'Recherche des filieres reussie.',
      data: store.getFilieres()
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la recherche des filieres.',
      error: error.message
    })
  }
}

const createFiliere = async (req, res) => {
  try {
    const filiere = store.createFiliere(req.body)
    res.status(201).json({
      success: true,
      message: 'Filiere ajoutee avec succes.',
      data: filiere
    })
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
      error: error.message
    })
  }
}

module.exports = {
  getAllFilieres,
  createFiliere
}
