const express = require('express')
const router  = express.Router()
const ctrl    = require('../controllers/exportController')
 
// Affectations encadrants
router.get('/affectations/pdf',           ctrl.exportAffectationsPDF)
router.get('/affectations/excel',         ctrl.exportAffectationsExcel)
 
// Planning des soutenances
router.get('/planning/pdf',               ctrl.exportPlanningPDF)
router.get('/planning/excel',             ctrl.exportPlanningExcel)
 
//  PVs individuels (ZIP de tous les PVs)
router.get('/pvs/zip',                    ctrl.exportPVsZip)
 
//  PVs classés par encadrant (ZIP de dossiers)
router.get('/pvs/par-encadrant',          ctrl.exportPVsParEncadrant)
 
module.exports = router
 