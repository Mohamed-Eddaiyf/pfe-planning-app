const express = require('express')

const router = express.Router()
const { getAllFilieres, createFiliere } = require('../controllers/filiere.controller')

router.get('/', getAllFilieres)
router.post('/', createFiliere)

module.exports = router
