const express = require("express")

const router = express.Router()

const infoPfeController = require("../controllers/infoPfeController")

router.get("/", infoPfeController.getAllInfoPfe)

router.get("/groupes-sans-info", infoPfeController.getGroupesSansInfoPfe)

router.post("/", infoPfeController.createInfoPfe)

router.put("/:id", infoPfeController.updateInfoPfe)

router.delete("/:id", infoPfeController.deleteInfoPfe)

module.exports = router