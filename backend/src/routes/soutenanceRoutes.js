const express = require("express")

const router = express.Router()

const soutenanceController = require("../controllers/soutenanceController")

router.get("/", soutenanceController.getAllSoutenances)

router.get("/diagnostic", soutenanceController.diagnosticSoutenances)

router.post("/generer", soutenanceController.genererSoutenancesAutomatiquement)

router.post("/generer-creneaux", soutenanceController.genererCreneauxPourDate)

router.post("/planifier", soutenanceController.genererPlanningAutomatiquement)

router.get("/verifier-planning", soutenanceController.verifierPlanningSoutenances)

router.get("/:id", soutenanceController.getSoutenanceById)

router.put("/:id/planning", soutenanceController.updatePlanningSoutenance)

router.delete("/:id", soutenanceController.deleteSoutenance)

module.exports = router