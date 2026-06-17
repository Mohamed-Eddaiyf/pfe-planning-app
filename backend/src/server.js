
const express = require('express')
const cors    = require('cors')
const path    = require('path')
require('dotenv').config()

const testRoutes                   = require('./routes/test.routes')
const etudiantRoutes               = require('./routes/etudiant.routes')
const professeurRoutes             = require('./routes/professeur.routes')
const salleRoutes                  = require('./routes/salle.routes')
const filiereRoutes                = require('./routes/filiere.routes')
const affectationEncadrementRoutes = require('./routes/affectationEncadrementRoutes')
const infoPfeRoutes                = require('./routes/infoPfeRoutes')
const soutenanceRoutes             = require('./routes/soutenanceRoutes')
const importRoutes                 = require('./routes/importRoutes')
const groupeRoutes                 = require('./routes/groupeRoutes')
const dashboardRoutes              = require('./routes/dashboardRoutes')
const exportRoutes                 = require('./routes/exportRoutes')
const databaseRoutes               = require('./routes/databaseRoutes')

const app = express()

app.use(cors())
app.use(express.json())

app.use('/api',                          testRoutes)
app.use('/api/etudiants',                etudiantRoutes)
app.use('/api/professeurs',              professeurRoutes)
app.use('/api/salles',                   salleRoutes)
app.use('/api/filieres',                 filiereRoutes)
app.use('/api/affectation-encadrement',  affectationEncadrementRoutes)
app.use('/api/info-pfe',                 infoPfeRoutes)
app.use('/api/soutenances',              soutenanceRoutes)
app.use('/api/import',                   importRoutes)
app.use('/api/groupes',                  groupeRoutes)
app.use('/api/dashboard',                dashboardRoutes)
app.use('/api/exports',                  exportRoutes)
app.use('/api/database',                 databaseRoutes)

const frontendPath = path.join(__dirname, '../../frontend')
app.use(express.static(frontendPath))

app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'))
})

const port = process.env.PORT || 5000
app.listen(port, () => {
    console.log(`App is running at http://localhost:${port}`)
})
