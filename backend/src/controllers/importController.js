const fs = require('fs')
const importService = require('../services/importService')

function deleteUploadedFile(filePath) {
    if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
    }
}

async function previewExcelFile(req, res) {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Aucun fichier Excel n'a ete envoye."
            })
        }

        const result = await importService.readExcelFile(req.file.path)

        deleteUploadedFile(req.file.path)

        res.status(200).json({
            success: true,
            message: "Fichier Excel lu avec succes.",
            data: {
                sheetName: result.sheetName,
                headerRowNumber: result.headerRowNumber,
                columns: result.columns,
                normalizedColumns: result.normalizedColumns,
                totalRows: result.rows.length,
                previewRows: result.rows.slice(0, 5)
            }
        })

    } catch (error) {
        if (req.file) {
            deleteUploadedFile(req.file.path)
        }

        console.error("Erreur lecture fichier Excel :", error)

        res.status(500).json({
            success: false,
            message: `Erreur lors de la lecture du fichier Excel : ${error.message}`,
            error: error.message
        })
    }
}

async function importProfesseurs(req, res) {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Aucun fichier Excel n'a ete envoye."
            })
        }

        const replaceExisting = req.query.replace === 'true' || req.query.mode === 'replace'

        const result = await importService.importProfesseursFromExcel(req.file.path, { replaceExisting })

        deleteUploadedFile(req.file.path)

        res.status(201).json({
            success: true,
            message: "Importation des professeurs terminee avec succes.",
            data: result
        })

    } catch (error) {
        if (req.file) {
            deleteUploadedFile(req.file.path)
        }

        console.error("Erreur importation professeurs :", error)

        res.status(500).json({
            success: false,
            message: `Erreur lors de l'importation des professeurs : ${error.message}`,
            error: error.message
        })
    }
}

async function importWorkbook(req, res) {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Aucun fichier Excel n'a ete envoye."
            })
        }

        const result = await importService.importWorkbookFromExcel(req.file.path)

        deleteUploadedFile(req.file.path)

        res.status(201).json({
            success: true,
            message: "Importation du workbook multi-feuilles terminee avec succes.",
            data: result
        })

    } catch (error) {
        if (req.file) {
            deleteUploadedFile(req.file.path)
        }

        console.error("Erreur importation workbook :", error)

        res.status(error.statusCode || 500).json({
            success: false,
            message: `Erreur lors de l'importation du workbook : ${error.message}`,
            error: error.message,
            data: error.data || null
        })
    }
}

async function importEtudiants(req, res) {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Aucun fichier Excel n'a ete envoye."
            })
        }

        const { code_filiere } = req.params

        if (!code_filiere) {
            deleteUploadedFile(req.file.path)

            return res.status(400).json({
                success: false,
                message: "Le code de la filiere est obligatoire."
            })
        }

        const result = await importService.importEtudiantsFromExcel(
            req.file.path,
            code_filiere
        )

        deleteUploadedFile(req.file.path)

        res.status(201).json({
            success: true,
            message: "Importation des etudiants terminee avec succes.",
            data: result
        })

    } catch (error) {
        if (req.file) {
            deleteUploadedFile(req.file.path)
        }

        console.error("Erreur importation etudiants :", error)

        res.status(500).json({
            success: false,
            message: `Erreur lors de l'importation des etudiants : ${error.message}`,
            error: error.message
        })
    }
}


async function importInfoPfe(req, res) {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Aucun fichier Excel n'a ete envoye."
            })
        }

        const replaceExisting = req.query.replace === 'true' || req.query.mode === 'replace'

        const result = await importService.importInfoPfeFromExcel(req.file.path, { replaceExisting })

        deleteUploadedFile(req.file.path)

        res.status(201).json({
            success: true,
            message: "Importation des informations PFE terminee avec succes.",
            data: result
        })

    } catch (error) {
        if (req.file) {
            deleteUploadedFile(req.file.path)
        }

        console.error("Erreur importation informations PFE :", error)

        res.status(500).json({
            success: false,
            message: `Erreur lors de l'importation des informations PFE : ${error.message}`,
            error: error.message
        })
    }
}

module.exports = {
    previewExcelFile,
    importWorkbook,
    importProfesseurs,
    importEtudiants,
    importInfoPfe
}
