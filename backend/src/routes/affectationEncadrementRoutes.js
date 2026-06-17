const express = require('express')

const router = express.Router()

const affectationEncadrementController = require('../controllers/affectationEncadrementController')

router.post('/generer' , affectationEncadrementController.genererAffectationEncadrants)

router.get('/' , affectationEncadrementController.getAffectationsEncadrement)

module.exports = router