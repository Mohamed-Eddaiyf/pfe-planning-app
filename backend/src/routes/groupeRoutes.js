const express = require('express')

const groupeController = require('../controllers/groupeController')

const router = express.Router()

router.get('/etudiants-disponibles', groupeController.getEtudiantsDisponibles)

router.get('/', groupeController.getAllGroupes)

router.post('/binome', groupeController.createBinome)

router.post('/generer-monomes', groupeController.genererMonomes)

router.get('/:id', groupeController.getGroupeById)

router.delete('/:id', groupeController.deleteGroupe)

module.exports = router