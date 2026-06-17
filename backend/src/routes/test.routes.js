const express = require('express')

const router = express.Router()

const { testServer , testdatabase } = require('../controllers/test.controller')

router.get('/health' , testServer)
router.get('/test-db' , testdatabase)

module.exports = router