const express    = require('express')
const router     = express.Router()
const ctrl       = require('../controllers/dashboardController')
 
// Résumé général (toutes les stats principales)
router.get('/resume',                    ctrl.getResume)
 
// Groupes et étudiants par filière
router.get('/groupes-par-filiere',       ctrl.getGroupesParFiliere)
router.get('/etudiants-par-filiere',     ctrl.getEtudiantsParFiliere)
 
// Charge et participation des professeurs
router.get('/charge-encadrants',         ctrl.getChargeEncadrants)
router.get('/soutenances-par-professeur', ctrl.getSoutenancesParProfesseur)
 
// Langues des sujets PFE
router.get('/langues-pfe',               ctrl.getLanguesPfe)
 
// Anomalies du planning
router.get('/anomalies',                 ctrl.getAnomalies)
 
module.exports = router
 