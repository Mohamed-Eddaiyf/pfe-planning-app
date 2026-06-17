const dashboardService = require('../services/dashboardService')
 
// GET /api/dashboard/resume
const getResume = async (req, res) => {
    try {
        const data = await dashboardService.getResume()
        res.status(200).json({
            success: true,
            message: 'Résumé général récupéré avec succès',
            data
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la récupération du résumé',
            error: error.message
        })
    }
}
 
// GET /api/dashboard/groupes-par-filiere
const getGroupesParFiliere = async (req, res) => {
    try {
        const data = await dashboardService.getGroupesParFiliere()
        res.status(200).json({
            success: true,
            message: 'Groupes par filière récupérés',
            data
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la récupération des groupes par filière',
            error: error.message
        })
    }
}
 
// GET /api/dashboard/etudiants-par-filiere
const getEtudiantsParFiliere = async (req, res) => {
    try {
        const data = await dashboardService.getEtudiantsParFiliere()
        res.status(200).json({
            success: true,
            message: 'Étudiants par filière récupérés',
            data
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la récupération des étudiants par filière',
            error: error.message
        })
    }
}
 
// GET /api/dashboard/charge-encadrants
const getChargeEncadrants = async (req, res) => {
    try {
        const data = await dashboardService.getChargeEncadrants()
        res.status(200).json({
            success: true,
            message: 'Charge des encadrants récupérée',
            data
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la récupération de la charge',
            error: error.message
        })
    }
}
 
// GET /api/dashboard/soutenances-par-professeur
const getSoutenancesParProfesseur = async (req, res) => {
    try {
        const data = await dashboardService.getSoutenancesParProfesseur()
        res.status(200).json({
            success: true,
            message: 'Soutenances par professeur récupérées',
            data
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la récupération des soutenances par prof',
            error: error.message
        })
    }
}
 
// GET /api/dashboard/langues-pfe
const getLanguesPfe = async (req, res) => {
    try {
        const data = await dashboardService.getLanguesPfe()
        res.status(200).json({
            success: true,
            message: 'Répartition des langues PFE récupérée',
            data
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la récupération des langues',
            error: error.message
        })
    }
}
 
// GET /api/dashboard/anomalies
const getAnomalies = async (req, res) => {
    try {
        const data = await dashboardService.getAnomalies()
        res.status(200).json({
            success: true,
            message: 'Anomalies détectées',
            data
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Erreur lors de la détection des anomalies',
            error: error.message
        })
    }
}
 
module.exports = {
    getResume,
    getGroupesParFiliere,
    getEtudiantsParFiliere,
    getChargeEncadrants,
    getSoutenancesParProfesseur,
    getLanguesPfe,
    getAnomalies
}