const store = require('../services/excelStore')

const getalletudiants = async (req, res) => {
  try {
    res.status(200).json({ success: true, message: 'Recherche des etudiants reussie.', data: store.getEtudiants() })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur lors de la recherche des etudiants.', error: error.message })
  }
}

const getetudiantById = async (req, res) => {
  try {
    const etudiant = store.getEtudiants().find(row => String(row.id_etudiant) === String(req.params.id))
    if (!etudiant) return res.status(404).json({ success: false, message: 'Etudiant introuvable.' })
    res.status(200).json({ success: true, data: etudiant })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur lors de la recherche de l etudiant.', error: error.message })
  }
}

const createtudiant = async (req, res) => {
  try {
    const etudiant = store.createEtudiant(req.body)
    res.status(201).json({ success: true, message: 'Etudiant ajoute avec succes.', data: etudiant })
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message, error: error.message })
  }
}

const updateEtudiant = async (req, res) => {
  res.status(501).json({
    success: false,
    message: "La modification manuelle d'un etudiant n'est pas encore exposee en mode Excel-only. Modifie le workbook puis reimporte-le."
  })
}

const deleteEtudiant = async (req, res) => {
  try {
    const affectedRows = store.deleteEtudiant(req.params.id)
    if (!affectedRows) return res.status(404).json({ success: false, message: 'Etudiant introuvable.' })
    res.status(200).json({ success: true, message: 'Etudiant supprime avec succes.' })
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message, error: error.message })
  }
}

async function cleanupDuplicateEtudiants(req, res) {
  res.status(200).json({
    success: true,
    message: 'Le nettoyage des doublons est integre a l import Excel-only.',
    data: []
  })
}

async function resetAllEtudiants(req, res) {
  try {
    const details = store.resetAllEtudiants()
    res.status(200).json({
      success: true,
      message: 'Liste des etudiants videe. Les donnees generees liees ont ete supprimees.',
      tables_reinitialisees: details
    })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur lors de la suppression des etudiants.', error: error.message })
  }
}

module.exports = {
  getalletudiants,
  getetudiantById,
  createtudiant,
  updateEtudiant,
  deleteEtudiant,
  cleanupDuplicateEtudiants,
  resetAllEtudiants
}
