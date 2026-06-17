const store = require('../services/excelStore')

const getallprofesseurs = async (req, res) => {
  try {
    res.status(200).json({ success: true, message: 'Recherche des professeurs reussie.', data: store.getProfesseurs() })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur lors de la recherche des professeurs.', error: error.message })
  }
}

const getprofesseurById = async (req, res) => {
  try {
    const professeur = store.getProfesseurs().find(row => String(row.id_professeur) === String(req.params.id))
    if (!professeur) return res.status(404).json({ success: false, message: 'Professeur introuvable.' })
    res.status(200).json({ success: true, data: professeur })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur lors de la recherche du professeur.', error: error.message })
  }
}

const createprofesseur = async (req, res) => {
  try {
    const professeur = store.createProfesseur(req.body)
    res.status(201).json({ success: true, message: 'Professeur ajoute avec succes.', data: professeur })
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message, error: error.message })
  }
}

const updateprofesseur = async (req, res) => {
  res.status(501).json({
    success: false,
    message: "La modification manuelle d'un professeur n'est pas encore exposee en mode Excel-only. Modifie le workbook puis reimporte-le."
  })
}

const deleteProfesseur = async (req, res) => {
  try {
    const result = store.deleteProfesseur(req.params.id, req.query.force === 'true')
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Professeur introuvable.' })
    res.status(200).json({ success: true, message: 'Professeur supprime avec succes.', data: result })
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
      error: error.message,
      canForceDelete: Boolean(error.data?.canForceDelete),
      data: error.data?.usage || null
    })
  }
}

async function cleanupDuplicateProfesseurs(req, res) {
  res.status(200).json({
    success: true,
    message: 'Le nettoyage des doublons est integre a l import Excel-only.',
    data: []
  })
}

async function resetAllProfesseurs(req, res) {
  try {
    const details = store.resetAllProfesseurs()
    res.status(200).json({
      success: true,
      message: 'Liste des professeurs videe. Les affectations et soutenances liees ont ete supprimees.',
      tables_reinitialisees: details
    })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur lors de la suppression des professeurs.', error: error.message })
  }
}

module.exports = {
  getallprofesseurs,
  getprofesseurById,
  createprofesseur,
  updateprofesseur,
  deleteProfesseur,
  cleanupDuplicateProfesseurs,
  resetAllProfesseurs
}
