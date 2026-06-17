const store = require('../services/excelStore')

const getallsalles = async (req, res) => {
  try {
    res.status(200).json({ success: true, message: 'Recherche des salles reussie.', data: store.getSalles() })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur lors de la recherche des salles.', error: error.message })
  }
}

const getsalleById = async (req, res) => {
  try {
    const salle = store.getSalles().find(row => String(row.id_salle) === String(req.params.id))
    if (!salle) return res.status(404).json({ success: false, message: 'Salle introuvable.' })
    res.status(200).json({ success: true, data: salle })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur lors de la recherche de la salle.', error: error.message })
  }
}

const createsalle = async (req, res) => {
  try {
    const salle = store.createSalle(req.body)
    res.status(201).json({ success: true, message: 'Salle ajoutee avec succes.', id_salle: salle.id_salle, data: salle })
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message, error: error.message })
  }
}

const updatesalle = async (req, res) => {
  res.status(501).json({
    success: false,
    message: "La modification manuelle d'une salle n'est pas encore exposee en mode Excel-only. Modifie le workbook puis reimporte-le."
  })
}

const deleteSalle = async (req, res) => {
  try {
    const affectedRows = store.deleteSalle(req.params.id)
    if (!affectedRows) return res.status(404).json({ success: false, message: 'Salle introuvable.' })
    res.status(200).json({ success: true, message: 'Salle supprimee avec succes.' })
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message, error: error.message })
  }
}

module.exports = {
  getallsalles,
  getsalleById,
  createsalle,
  updatesalle,
  deleteSalle
}
