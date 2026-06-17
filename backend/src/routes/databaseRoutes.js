const express = require('express')
const router = express.Router()
const databaseController = require('../controllers/databaseController')

router.delete('/reset', databaseController.resetDatabase)

module.exports = router
