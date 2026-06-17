const affectationEncadrementService = require('../services/affectationEncadrementService')

async function genererAffectationEncadrants(req , res) {
    try {
        const result = await affectationEncadrementService.genererAffectationEncadrants()

        res.status(200).json({
            success : true ,
            message : result.message ,
            nombreGroupesAffectes : result.nombreGroupesAffectes ,
            affectations : result.affectations
        })
    }catch (error) {
        console.error('Erreur generation affectation encadrants :', error)
        res.status(500).json({
            succes : false ,
            message : 'Erreur lors de la generation ' ,
            error : error.message
        })
    }
}


async function getAffectationsEncadrement(req , res) {
    try {
        const affectations = await affectationEncadrementService.getAffectationsEncadrement()

        res.status(200).json({
            succes : true ,
            data : affectations
        })
    } catch (error) {
        console.error('Erreur recuperation encadrement :', error)
        res.status(500).json({
            succes : false ,
            message : 'Erreur lors de la recuperation d encadrement' ,
            error : error.message
        })
    }
}

module.exports = {
    genererAffectationEncadrants,
    getAffectationsEncadrement
}