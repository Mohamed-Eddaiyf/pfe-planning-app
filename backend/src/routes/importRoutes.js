const express = require('express')
const multer = require('multer')
const path = require('path')

const importController = require('../controllers/importController')

const router = express.Router()

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'src/uploads')
    },

    filename: function (req, file, cb) {
        const uniqueName = Date.now() + '-' + file.originalname
        cb(null, uniqueName)
    }
})

const fileFilter = function (req, file, cb) {
    const allowedExtensions = ['.xlsx', '.xls', '.csv']
    const fileExtension = path.extname(file.originalname).toLowerCase()

    if (allowedExtensions.includes(fileExtension)) {
        cb(null, true)
    } else {
        cb(new Error('Seuls les fichiers Excel ou CSV sont autorises.'))
    }
}

const upload = multer({
    storage: storage,
    fileFilter: fileFilter
})

router.post('/preview', upload.single('file'), importController.previewExcelFile)
router.post('/workbook', upload.single('file'), importController.importWorkbook)
router.post('/professeurs', upload.single('file'), importController.importProfesseurs)
router.post('/etudiants/:code_filiere', upload.single('file'), importController.importEtudiants)
router.post('/info-pfe', upload.single('file'), importController.importInfoPfe)

module.exports = router
