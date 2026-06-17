const express = require('express')

const router = express.Router()

const { getallsalles, getsalleById, createsalle, updatesalle, deleteSalle } = require('../controllers/salle.controller')

router.get('/' , getallsalles)
router.post('/' , createsalle)

router.get('/:id' , getsalleById)
router.put('/:id' , updatesalle)
router.delete('/:id' , deleteSalle)

module.exports = router