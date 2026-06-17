const infoPfeService = require('../services/infoPfeService')

async function getAllInfoPfe(req, res) {
    try {
        const infoPfe = await infoPfeService.getAllInfoPfe()

        res.status(200).json({
            success: true,
            data: infoPfe
        })
    } catch (error) {
        console.error('erreur lors de la recuperation de PFE : ', error)

        res.status(500).json({
            success: false,
            message: 'Erreur lors de la recuperation des informations PFE.',
            error: error.message
        })

    }
}


async function getGroupesSansInfoPfe(req, res) {
    try {
        const groupes = await infoPfeService.getGroupesSansInfoPfe()

        res.status(200).json({
            success: true,
            data: groupes
        })
    } catch (error) {
        console.error("Erreur recuperation groupes sans info PFE :", error)

        res.status(500).json({
            sucess: false,
            message: "Erreur lors de la recuperation des groupes sans information PFE.",
            error: error.message
        })
    }
}


async function createInfoPfe(req, res) {
    try {
        const {
            id_groupe,
            langue_code,
            intitule_rapport,
            description
        } = req.body

        if (!id_groupe || !intitule_rapport || !langue_code) {
            return res.status(400).json({
                success: false,
                message: "id_groupe, langue_code et intitule_rapport sont obligatoires."
            })
        }

        const nouvelleInfoPfe = await infoPfeService.createInfoPfe({
            id_groupe,
            langue_code,
            intitule_rapport,
            description
        })

        res.status(201).json({
            success: true,
            message: "Information PFE ajoutee avec succes.",
            data: nouvelleInfoPfe
        })
    } catch (error) {
        console.error("Erreur creation info PFE :", error)

        res.status(500).json({
            success: false,
            message: "Erreur lors de l'ajout de l'information PFE.",
            error: error.message
        })
    }
}


async function updateInfoPfe(req, res) {
  try {
    const { id } = req.params

    const {
      langue_code,
      intitule_rapport,
      description,
      statut
    } = req.body

    if (!intitule_rapport || !langue_code) {
      return res.status(400).json({
        success: false,
        message: "intitule_rapport et langue_code sont obligatoire."
      })
    }

    const affectedRows = await infoPfeService.updateInfoPfe(id, {
      langue_code,
      intitule_rapport,
      description,
      statut
    })

    if (affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Information PFE introuvable."
      })
    }

    res.status(200).json({
      success: true,
      message: "Information PFE modifiee avec succes."
    })

  } catch (error) {
    console.error("Erreur modification info PFE :", error)

    res.status(500).json({
      success: false,
      message: "Erreur lors de la modification de l'information PFE.",
      error: error.message
    })
  }
}

async function deleteInfoPfe(req, res) {
  try {
    const { id } = req.params

    const affectedRows = await infoPfeService.deleteInfoPfe(id)

    if (affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Information PFE introuvable."
      })
    }

    res.status(200).json({
      success: true,
      message: "Information PFE supprimee avec succes."
    })

  } catch (error) {
    console.error("Erreur suppression info PFE :", error)

    res.status(500).json({
      success: false,
      message: "Erreur lors de la suppression de l'information PFE.",
      error: error.message
    })
  }
}

module.exports = {
  getAllInfoPfe,
  getGroupesSansInfoPfe,
  createInfoPfe,
  updateInfoPfe,
  deleteInfoPfe
}