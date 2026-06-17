const express = require('express')

const router = express.Router()

const { getalletudiants , getetudiantById , createtudiant, updateEtudiant, deleteEtudiant, cleanupDuplicateEtudiants, resetAllEtudiants } = require('../controllers/etudiant.controller')

router.get('/' , getalletudiants)
router.post('/' , createtudiant)
router.post('/cleanup-doublons', cleanupDuplicateEtudiants)
router.delete('/reset-all', resetAllEtudiants)
router.get('/:id' , getetudiantById)
router.put('/:id' , updateEtudiant)
router.delete('/:id' , deleteEtudiant)



module.exports = router