const groupeService = require('../services/groupeService')

async function getEtudiantsDisponibles(req, res) {
    try {
        const { search } = req.query

        const etudiants = await groupeService.getEtudiantsDisponibles(search)

        res.status(200).json({
            success: true,
            data: etudiants
        })

    } catch (error) {
        console.error("Erreur recuperation etudiants disponibles :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la recuperation des etudiants disponibles.",
            error: error.message
        })
    }
}

async function getAllGroupes(req, res) {
    try {
        const groupes = await groupeService.getAllGroupes()

        res.status(200).json({
            success: true,
            data: groupes
        })

    } catch (error) {
        console.error("Erreur recuperation groupes :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la recuperation des groupes.",
            error: error.message
        })
    }
}

async function getGroupeById(req, res) {
    try {
        const { id } = req.params

        const groupe = await groupeService.getGroupeById(id)

        if (!groupe) {
            return res.status(404).json({
                success: false,
                message: "Groupe introuvable."
            })
        }

        res.status(200).json({
            success: true,
            data: groupe
        })

    } catch (error) {
        console.error("Erreur recuperation groupe :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la recuperation du groupe.",
            error: error.message
        })
    }
}

async function createBinome(req, res) {
    try {
        const {
            id_etudiant_1,
            id_etudiant_2
        } = req.body

        if (!id_etudiant_1 || !id_etudiant_2) {
            return res.status(400).json({
                success: false,
                message: "id_etudiant_1 et id_etudiant_2 sont obligatoires."
            })
        }

        const groupe = await groupeService.createBinome(id_etudiant_1, id_etudiant_2)

        res.status(201).json({
            success: true,
            message: "Binome cree avec succes.",
            data: groupe
        })

    } catch (error) {
        console.error("Erreur creation binome :", error)

        res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode ? error.message : "Erreur lors de la creation du binome.",
            error: error.message
        })
    }
}

async function genererMonomes(req, res) {
    try {
        const resultat = await groupeService.genererMonomes()

        res.status(201).json({
            success: true,
            message: "Generation des groupes individuels terminee avec succes.",
            data: resultat
        })

    } catch (error) {
        console.error("Erreur generation monomes :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la generation des groupes individuels.",
            error: error.message
        })
    }
}

async function deleteGroupe(req, res) {
    try {
        const { id } = req.params

        const affectedRows = await groupeService.deleteGroupe(id)

        if (affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Groupe introuvable."
            })
        }

        res.status(200).json({
            success: true,
            message: "Groupe supprime avec succes."
        })

    } catch (error) {
        console.error("Erreur suppression groupe :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la suppression du groupe.",
            error: error.message
        })
    }
}

module.exports = {
    getEtudiantsDisponibles,
    getAllGroupes,
    getGroupeById,
    createBinome,
    genererMonomes,
    deleteGroupe
}