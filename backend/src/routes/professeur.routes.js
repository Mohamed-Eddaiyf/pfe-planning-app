const express = require('express')

const router = express.Router()

const { getallprofesseurs , getprofesseurById , createprofesseur, updateprofesseur, deleteProfesseur, cleanupDuplicateProfesseurs, resetAllProfesseurs } = require('../controllers/professeur.controller')

router.get('/' , getallprofesseurs)
router.post('/' , createprofesseur)
router.post('/cleanup-doublons', cleanupDuplicateProfesseurs)
router.delete('/reset-all', resetAllProfesseurs)

router.get('/:id' , getprofesseurById)
router.put('/:id' , updateprofesseur)
router.delete('/:id' , deleteProfesseur)


module.exports = router