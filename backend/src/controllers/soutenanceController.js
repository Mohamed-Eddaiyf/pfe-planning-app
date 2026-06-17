const soutenanceService = require('../services/soutenanceService')

async function getAllSoutenances(req, res) {
    try {
        const soutenances = await soutenanceService.getAllSoutenances()

        res.status(200).json({
            success: true,
            data: soutenances
        })
    } catch (error) {
        console.error('Erreur lors de la recuperation des soutenances : ', error)

        res.status(500).json({
            success: false,
            message: 'Erreur lors de la recuperation des soutenances.',
            error: error.message
        })

    }

}



async function diagnosticSoutenances(req, res) {
    try {
        const diagnostic = await soutenanceService.getDiagnosticSoutenances()

        res.status(200).json({
            success: true,
            message: "Diagnostic des soutenances recupere avec succes.",
            data: diagnostic
        })
    } catch (error) {
        console.error("Erreur diagnostic soutenances :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors du diagnostic des soutenances.",
            error: error.message
        })
    }
}

async function getSoutenanceById(req, res) {
    try {
        const { id } = req.params

        const soutenance = await soutenanceService.getSoutenanceById(id)

        if (!soutenance) {
            return res.status(404).json({
                success: false,
                message: "Soutenance introuvable."
            })
        }

        res.status(200).json({
            success: true,
            data: soutenance
        })

    } catch (error) {
        console.error("Erreur recuperation soutenance :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la recuperation de la soutenance.",
            error: error.message
        })
    }

}


async function createSoutenance(req, res) {
    try {
        const {
            id_groupe,
            id_salle,
            id_creneau,
            id_membre_jury_1,
            id_membre_jury_2
        } = req.body

        if (!id_groupe || !id_membre_jury_1 || !id_membre_jury_2) {
            return res.status(400).json({
                success: false,
                message: "id_groupe, id_membre_jury_1 et id_membre_jury_2 sont obligatoires."
            })
        }

        const jury1 = Number(id_membre_jury_1)
        const jury2 = Number(id_membre_jury_2)

        if (jury1 === jury2) {
            return res.status(400).json({
                success: false,
                message: "Les deux membres du jury doivent etre differents."
            })
        }

        const affectationEncadrant = await soutenanceService.getEncadrantByGroupe(id_groupe)

        if (!affectationEncadrant) {
            return res.status(400).json({
                success: false,
                message: "Ce groupe n'a pas encore d'encadrant affecte."
            })
        }

        const idEncadrant = Number(affectationEncadrant.id_encadrant)

        if (jury1 === idEncadrant || jury2 === idEncadrant) {
            return res.status(400).json({
                success: false,
                message: "Les membres du jury doivent etre differents de l'encadrant."
            })
        }

        const nouvelleSoutenance = await soutenanceService.createSoutenance({
            id_groupe,
            id_salle,
            id_creneau,
            id_membre_jury_1,
            id_membre_jury_2
        })

        res.status(201).json({
            success: true,
            message: "Soutenance ajoutee avec succes.",
            data: nouvelleSoutenance
        })

    } catch (error) {
        console.error("Erreur creation soutenance :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la creation de la soutenance.",
            error: error.message
        })
    }
}


async function genererSoutenancesAutomatiquement(req, res) {
    try {
        const resultat = await soutenanceService.genererSoutenancesAutomatiquement()

        const message = resultat.total_soutenances_creees > 0
            ? `Generation terminee : ${resultat.total_soutenances_creees} soutenance(s) creee(s).`
            : "Generation terminee, mais 0 soutenance creee. Verifie que chaque groupe a un encadrant et une info PFE importee."

        res.status(201).json({
            success: true,
            warning: resultat.total_soutenances_creees === 0,
            message,
            data: resultat
        })

    } catch (error) {
        console.error("Erreur generation automatique soutenances :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la generation automatique des soutenances.",
            error: error.message
        })
    }
}


async function genererPlanningAutomatiquement(req, res) {
    try {
        const {
            date_debut,
            date_soutenance,
            reinitialiser,
            nombre_jours,
            duree_soutenance_minutes,
            repos_prof_minutes,
            matin_debut,
            matin_fin,
            apres_midi_debut,
            apres_midi_fin
        } = req.body || {}

        const resultat = await soutenanceService.genererPlanningAutomatiquement({
            date_debut: date_debut || date_soutenance || null,
            reinitialiser: reinitialiser !== false,
            nombre_jours,
            duree_soutenance_minutes,
            repos_prof_minutes,
            matin_debut,
            matin_fin,
            apres_midi_debut,
            apres_midi_fin
        })

        const message = resultat.warning
            ? "Planning genere partiellement : certaines soutenances n'ont pas pu respecter toutes les contraintes."
            : resultat.date_debut_effective
            ? `Generation automatique du planning terminee avec succes a partir du ${resultat.date_debut_effective}.`
            : "Generation automatique du planning terminee avec succes."

        res.status(201).json({
            success: true,
            message,
            data: resultat
        })

    } catch (error) {
        console.error("Erreur generation automatique planning :", error)

        res.status(error.statusCode || 500).json({
            success: false,
            message: "Erreur lors de la generation automatique du planning.",
            error: error.message,
            data: error.data || null
        })
    }
}

async function genererCreneauxPourDate(req, res) {
    try {
        const {
            date_soutenance,
            nombre_jours,
            duree_soutenance_minutes,
            matin_debut,
            matin_fin,
            apres_midi_debut,
            apres_midi_fin
        } = req.body

        if (!date_soutenance) {
            return res.status(400).json({
                success: false,
                message: "date_soutenance est obligatoire."
            })
        }

        const resultat = await soutenanceService.genererCreneauxPourDate(date_soutenance, {
            nombre_jours,
            duree_soutenance_minutes,
            matin_debut,
            matin_fin,
            apres_midi_debut,
            apres_midi_fin
        })

        res.status(201).json({
            success: true,
            message: "Generation automatique des creneaux terminee avec succes.",
            data: resultat
        })

    } catch (error) {
        console.error("Erreur generation creneaux :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la generation automatique des creneaux.",
            error: error.message
        })
    }
}


async function verifierPlanningSoutenances(req, res) {
    try {
        const resultat = await soutenanceService.verifierPlanningSoutenances()

        res.status(200).json({
            success: true,
            message: "Verification du planning terminee avec succes.",
            data: resultat
        })

    } catch (error) {
        console.error("Erreur verification planning :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la verification du planning.",
            error: error.message
        })
    }
}


async function updatePlanningSoutenance(req, res) {
    try {
        const { id } = req.params

        const {
            id_salle,
            id_creneau,
            statut
        } = req.body

        if (!id_salle || !id_creneau) {
            return res.status(400).json({
                success: false,
                message: "id_salle et id_creneau sont obligatoires pour planifier une soutenance."
            })
        }

        const affectedRows = await soutenanceService.updatePlanningSoutenance(id, {
            id_salle,
            id_creneau,
            statut
        })

        if (affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Soutenance introuvable."
            })
        }

        res.status(200).json({
            success: true,
            message: "Planification de la soutenance modifiee avec succes."
        })

    } catch (error) {
        console.error("Erreur modification planning soutenance :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la modification de la planification de la soutenance.",
            error: error.message
        })
    }
}


async function deleteSoutenance(req, res) {
    try {
        const { id } = req.params

        const affectedRows = await soutenanceService.deleteSoutenance(id)

        if (affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Soutenance introuvable."
            })
        }

        res.status(200).json({
            success: true,
            message: "Soutenance supprimee avec succes."
        })

    } catch (error) {
        console.error("Erreur suppression soutenance :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de la suppression de la soutenance.",
            error: error.message
        })
    }
}

module.exports = {
    getAllSoutenances,
    diagnosticSoutenances,
    getSoutenanceById,
    createSoutenance,
    genererSoutenancesAutomatiquement,
    genererPlanningAutomatiquement,
    genererCreneauxPourDate,
    verifierPlanningSoutenances,
    updatePlanningSoutenance,
    deleteSoutenance
}
