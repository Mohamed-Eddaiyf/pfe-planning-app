// ============================================================
// src/controllers/exportController.js
// Exports strictement alignés sur les modèles fournis :
// 1) Affectation encadrants : tableau par encadrant avec nombre dynamique d’étudiants
// 2) Planning soutenances : tableau A3 paysage, colonnes officielles
// 3) PVs / Fiches d'évaluation : une fiche individuelle par étudiant
// ============================================================

const PDFDocument   = require('pdfkit')
const ExcelJS       = require('exceljs')
const archiver      = require('archiver')
const exportService = require('../services/exportService')

const ACADEMIC_YEAR = process.env.ANNEE_UNIVERSITAIRE || '2024/2025'

// ─────────────────────────────────────────────────────────────
// Utilitaires généraux
// ─────────────────────────────────────────────────────────────
function clean(value, fallback = '') {
    if (value === null || value === undefined) return fallback
    return String(value).trim() || fallback
}

function removeAccents(value) {
    return clean(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
}

function fullNameParts(personne = {}) {
    const nom = clean(personne.nom)
    const prenom = clean(personne.prenom)
    return { nom, prenom, full: clean(`${nom} ${prenom}`) }
}

function fullName(prenom, nom) {
    return clean(`${clean(nom)} ${clean(prenom)}`)
}

function safeFilename(value) {
    return clean(value, 'document')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
}

function fmtDate(d) {
    if (!d) return ''

    if (d instanceof Date) {
        const year = d.getFullYear()
        const month = String(d.getMonth() + 1).padStart(2, '0')
        const day = String(d.getDate()).padStart(2, '0')
        return `${day}/${month}/${year}`
    }

    const value = String(d).trim()

    const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
    if (iso) {
        const [, year, month, day] = iso
        return `${String(Number(day)).padStart(2, '0')}/${String(Number(month)).padStart(2, '0')}/${year}`
    }

    const fr = value.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/)
    if (fr) {
        const [, day, month, year] = fr
        return `${String(Number(day)).padStart(2, '0')}/${String(Number(month)).padStart(2, '0')}/${year}`
    }

    const dt = new Date(value)
    if (Number.isNaN(dt.getTime())) return value
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`
}

function fmtHeureCourt(h) {
    if (!h) return ''
    const raw = String(h)
    const [hh = '0', mm = '0'] = raw.split(':')
    const heure = String(parseInt(hh, 10))
    const minutes = parseInt(mm, 10)
    return minutes ? `${heure}h${String(minutes).padStart(2, '0')}` : `${heure}h`
}

function normalizeFiliere(filiere) {
    // Normalisation robuste : enlève les accents et transforme les noms longs
    // de la base en sigles courts pour les exports officiels.
    const f = removeAccents(filiere).toUpperCase()
    if (!f) return ''

    // Filière Ingénierie des Données
    if (f === 'ID' || f.includes('DONNE') || f.includes('DATA')) return 'ID'

    // Filière Transformation Digitale et Intelligence Artificielle
    if (
        f === 'TDIA' ||
        f.includes('TRANSFORMATION') ||
        f.includes('DIGITALE') ||
        f.includes('INTELLIGENCE') ||
        f.includes('ARTIFICIELLE') ||
        f === 'AI' ||
        f === 'IA'
    ) return 'TDIA'

    // Gardé uniquement comme compatibilité avec les anciens fichiers modèle.
    if (f === 'GI' || f.includes('GENIE INFORMATIQUE') || f.includes('INFORMATIQUE')) return 'GI'

    return f
}

function filiereColor(filiere) {
    const f = normalizeFiliere(filiere)
    if (f === 'ID') return '#F4B183'                 // orange comme le modèle ID
    if (f === 'TDIA' || f === 'GI') return '#B4C6E7' // bleu pour la deuxième filière
    return '#FFFFFF'
}

const FILIERE_COLORS = [
    '#B4C6E7', '#F4B183', '#C6E0B4', '#FFE699',
    '#D9EAD3', '#D9D2E9', '#FCE4D6', '#BDD7EE',
    '#E2F0D9', '#F8CBAD', '#DDEBF7', '#EADCF8'
]

function buildFiliereColorMap(rows) {
    const codes = []
    const seen = new Set()

    for (const row of rows) {
        for (const etudiant of row.etudiants || []) {
            const code = normalizeFiliere(etudiant.filiere)
            if (!code || seen.has(code)) continue
            seen.add(code)
            codes.push(code)
        }
    }

    codes.sort((a, b) => a.localeCompare(b))
    const colorMap = new Map()
    codes.forEach((code, index) => {
        colorMap.set(code, FILIERE_COLORS[index % FILIERE_COLORS.length])
    })
    return colorMap
}

function getFiliereColor(filiere, colorMap = null) {
    const code = normalizeFiliere(filiere)
    if (colorMap?.has(code)) return colorMap.get(code)
    return filiereColor(code)
}

function drawFiliereLegend(doc, colorMap) {
    const filieres = [...colorMap.keys()]
    if (!filieres.length) return

    const swatchW = 32
    const itemW = 130
    const itemH = 18
    const gapY = 5
    const columns = Math.min(4, filieres.length)
    const totalW = columns * itemW
    const startX = (doc.page.width - totalW) / 2
    const startY = 145

    doc.font('Helvetica-Bold').fontSize(10).fillColor('#000000')
       .text('Filieres importees', startX, startY - 14, { width: totalW, align: 'center' })

    filieres.forEach((code, index) => {
        const col = index % columns
        const row = Math.floor(index / columns)
        const x = startX + (col * itemW)
        const y = startY + (row * (itemH + gapY))
        drawCell(doc, x, y, swatchW, itemH, '', { fill: colorMap.get(code), stroke: '#FFFFFF' })
        doc.font('Helvetica').fontSize(9).fillColor('#000000')
         .text(`Filiere ${code}`, x + swatchW + 6, y + 4, { width: itemW - swatchW - 8 })
    })
}

function filiereLegendBottomY(colorMap) {
    const count = colorMap?.size || 0
    if (!count) return 145
    const itemH = 18
    const gapY = 5
    const columns = Math.min(4, count)
    const rows = Math.ceil(count / columns)
    return 145 + ((rows - 1) * (itemH + gapY)) + itemH
}

function styleHeader(cell, color = '1F4E79') {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } }
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
        top: { style: 'thin' }, bottom: { style: 'thin' },
        left: { style: 'thin' }, right: { style: 'thin' }
    }
}

function styleData(cell, bg = 'FFFFFFFF') {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg.replace('#', 'FF') } }
    cell.font = { size: 10 }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
        top: { style: 'thin' }, bottom: { style: 'thin' },
        left: { style: 'thin' }, right: { style: 'thin' }
    }
}

function hashCode(str) {
    let h = 0
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0
    return Math.abs(h)
}

const PROF_COLORS = [
    '#00B050', '#FFFF00', '#FF66CC', '#92D050', '#00B0F0', '#FFC000',
    '#7030A0', '#A9D18E', '#C55A11', '#FF0000', '#9E480E', '#D9EAD3',
    '#B4C6E7', '#F4B183', '#A9A9A9', '#00FF00', '#8064A2', '#C6E0B4',
    '#FF99CC', '#CCFFCC', '#8DB4E2', '#D9EAD3', '#FCE4D6', '#BDD7EE'
]

function professorColor(name) {
    return PROF_COLORS[hashCode(clean(name)) % PROF_COLORS.length]
}

function exportPrerequisiteError(res, message, details = {}) {
    return res.status(409).json({
        success: false,
        message,
        details
    })
}

function assertRowsForExport(res, rows, message, details = {}) {
    if (rows.length > 0) return false
    exportPrerequisiteError(res, message, details)
    return true
}

async function assertPlanningCompletPourExport(res, rows) {
    const resume = await exportService.getResume()
    const total = Number(resume.total_soutenances || 0)
    const planifiees = Number(resume.soutenances_planifiees || rows.length || 0)

    if (assertRowsForExport(
        res,
        rows,
        "Aucune soutenance planifiee a exporter. Va dans Planning, clique sur Generer planning, puis relance l'export.",
        { total_soutenances: total, total_planifiees: planifiees, action_requise: 'generer_planning' }
    )) return true

    if (total > planifiees) {
        exportPrerequisiteError(
            res,
            `Planning incomplet : ${planifiees}/${total} soutenances sont planifiees. Corrige les contraintes ou augmente le nombre de jours avant l'export final.`,
            {
                total_soutenances: total,
                total_planifiees: planifiees,
                non_planifiees: total - planifiees,
                action_requise: 'generer_planning_complet'
            }
        )
        return true
    }

    return false
}

function drawCell(doc, x, y, w, h, text, options = {}) {
    const {
        fill = '#FFFFFF', stroke = '#000000', color = '#000000',
        font = 'Helvetica', size = 8, align = 'left', valign = 'middle',
        padding = 3, lineGap = -1
    } = options

    doc.save()
    doc.rect(x, y, w, h).fillAndStroke(fill, stroke)
    doc.fillColor(color).font(font).fontSize(size)

    const value = clean(text)
    const textHeight = doc.heightOfString(value, { width: Math.max(1, w - padding * 2), lineGap })
    let ty = y + padding
    if (valign === 'middle') ty = y + Math.max(padding, (h - textHeight) / 2)

    doc.text(value, x + padding, ty, {
        width: Math.max(1, w - padding * 2),
        height: Math.max(1, h - padding * 2),
        align,
        lineGap
    })
    doc.restore()
}

function drawTitleBox(doc, title, subtitle = '') {
    const w = 820
    const x = (doc.page.width - w) / 2
    const y = 38
    const h = subtitle ? 86 : 78

    doc.rect(x, y, w, h).lineWidth(2).strokeColor('#000000').stroke()
    doc.fillColor('#000000')
    doc.font('Helvetica-Bold').fontSize(16)
       .text('Ecole Nationale des Sciences Appliquées - Al Hoceima', x, y + 10, { width: w, align: 'center' })
    doc.font('Helvetica-Bold').fontSize(13)
       .text('Département Mathématiques et Informatique', x, y + 33, { width: w, align: 'center' })
    doc.font('Helvetica-Bold').fontSize(13)
       .text(title, x, y + 53, { width: w, align: 'center' })
    doc.font('Helvetica').fontSize(12)
       .text(subtitle || `Année Universitaire ${ACADEMIC_YEAR}`, x, y + 70, { width: w, align: 'center' })
}

// ─────────────────────────────────────────────────────────────
// Données transformées pour les tableaux stricts
// ─────────────────────────────────────────────────────────────
function buildAffectationsParEncadrant(groupes) {
    const map = new Map()

    for (const g of groupes) {
        const enc = g.encadrant || {}
        const key = enc.id || `${enc.nom}_${enc.prenom}`
        if (!map.has(key)) {
            map.set(key, {
                encadrant: enc,
                groupes: new Set(),
                etudiants: []
            })
        }

        const item = map.get(key)
        item.groupes.add(g.code_groupe)
        for (const e of (g.etudiants || [])) {
            item.etudiants.push({
                nom: clean(e.nom),
                prenom: clean(e.prenom),
                code: clean(e.code_etudiant),
                filiere: normalizeFiliere(e.filiere || g.filiere),
                groupe: clean(g.code_groupe)
            })
        }
    }

    const rows = [...map.values()].sort((a, b) => {
        const an = `${a.encadrant.nom} ${a.encadrant.prenom}`.toLowerCase()
        const bn = `${b.encadrant.nom} ${b.encadrant.prenom}`.toLowerCase()
        return an.localeCompare(bn)
    }).map(enc => ({
        encadrant: enc.encadrant,
        totalGroupes: enc.groupes.size,
        totalEtudiants: enc.etudiants.length,
        etudiants: enc.etudiants
    }))

    const maxEtudiants = Math.max(1, ...rows.map(r => r.etudiants.length))
    return { rows, maxEtudiants }
}

function buildPlanningRows(soutenances) {
    return soutenances.map((s, index) => ({
        id: index + 1,
        encadrant: fullName(s.prenom_encadrant, s.nom_encadrant),
        jury1: fullName(s.prenom_jury_1, s.nom_jury_1),
        jury2: fullName(s.prenom_jury_2, s.nom_jury_2),
        date: fmtDate(s.date_soutenance),
        heure: fmtHeureCourt(s.heure_debut),
        salle: clean(s.salle),
        etudiants: (s.etudiants && s.etudiants.length ? s.etudiants : [{}]).map(e => ({
            nom: clean(e.nom),
            prenom: clean(e.prenom),
            filiere: normalizeFiliere(e.filiere || e.code_filiere || e.nom_filiere)
        }))
    }))
}

// ═══════════════════════════════════════════════════════════
// 1. EXPORT AFFECTATIONS — PDF
// GET /api/exports/affectations/pdf
// ═══════════════════════════════════════════════════════════
const exportAffectationsPDF = async (req, res) => {
    try {
        const groupes = await exportService.getDonneesAffectations()
        const { rows, maxEtudiants } = buildAffectationsParEncadrant(groupes)
        const filiereColorMap = buildFiliereColorMap(rows)

        if (assertRowsForExport(
            res,
            rows,
            "Aucune affectation encadrant a exporter. Lance d'abord l'affectation des encadrants.",
            { total_affectations: 0, action_requise: 'generer_affectations' }
        )) return

        const doc = new PDFDocument({ size: 'A3', layout: 'landscape', margin: 8 })

        res.setHeader('Content-Type', 'application/pdf')
        res.setHeader('Content-Disposition', 'attachment; filename="Affectation_des_encadrants_PFE.pdf"')
        doc.pipe(res)

        const startX = 6
        const tableY = Math.max(210, filiereLegendBottomY(filiereColorMap) + 12)
        const rowH = 20
        const headerH1 = 24
        const headerH2 = 22

        // Largeur dynamique : le nombre de colonnes étudiant dépend du maximum réel
        // d'étudiants encadrés par un professeur.
        const tableW = doc.page.width - (startX * 2)
        const encNomW = 96
        const encPrenomW = 112
        const studentAreaW = tableW - encNomW - encPrenomW
        const pairW = studentAreaW / maxEtudiants
        const studentNomW = pairW * 0.55
        const studentPrenomW = pairW * 0.45
        const studentFont = maxEtudiants <= 4 ? 9.5 : maxEtudiants <= 6 ? 8.5 : 7.2

        function drawHeader() {
            drawTitleBox(doc, "Affectation des Encadrants de Projet de Fin d'Etude")

            drawFiliereLegend(doc, filiereColorMap)

            let x = startX
            drawCell(doc, x, tableY, encNomW + encPrenomW, headerH1, 'Encadrant', {
                fill: '#00B0F0', font: 'Helvetica-Bold', size: 13, align: 'center'
            })
            x += encNomW + encPrenomW
            drawCell(doc, x, tableY, studentAreaW, headerH1, 'Etudiants encadrés', {
                fill: '#00B0F0', font: 'Helvetica-Bold', size: 13, align: 'center'
            })

            x = startX
            drawCell(doc, x, tableY + headerH1, encNomW, headerH2, 'Nom', {
                fill: '#D9E1F2', font: 'Helvetica-BoldOblique', size: 11, align: 'center'
            })
            x += encNomW
            drawCell(doc, x, tableY + headerH1, encPrenomW, headerH2, 'Prénom', {
                fill: '#D9E1F2', font: 'Helvetica-BoldOblique', size: 11, align: 'center'
            })
            x += encPrenomW
            for (let i = 1; i <= maxEtudiants; i++) {
                drawCell(doc, x, tableY + headerH1, pairW, headerH2, `Etudiant ${i}`, {
                    fill: '#D9E1F2', font: 'Helvetica-BoldOblique', size: maxEtudiants <= 6 ? 11 : 9, align: 'center'
                })
                x += pairW
            }
        }

        drawHeader()
        let y = tableY + headerH1 + headerH2

        for (const row of rows) {
            if (y + rowH > doc.page.height - 20) {
                doc.addPage()
                drawHeader()
                y = tableY + headerH1 + headerH2
            }

            let x = startX
            const enc = fullNameParts(row.encadrant)
            drawCell(doc, x, y, encNomW, rowH, enc.nom.toUpperCase(), {
                fill: '#FFFFFF', font: 'Helvetica-Bold', size: 10
            })
            x += encNomW
            drawCell(doc, x, y, encPrenomW, rowH, enc.prenom, {
                fill: '#FFFFFF', font: 'Helvetica-Bold', size: 10
            })
            x += encPrenomW

            for (let i = 0; i < maxEtudiants; i++) {
                const e = row.etudiants[i] || {}
                const bg = getFiliereColor(e.filiere, filiereColorMap)
                drawCell(doc, x, y, studentNomW, rowH, clean(e.nom).toUpperCase(), {
                    fill: bg, size: studentFont
                })
                x += studentNomW
                drawCell(doc, x, y, studentPrenomW, rowH, clean(e.prenom), {
                    fill: bg, size: studentFont
                })
                x += studentPrenomW
            }
            y += rowH
        }

        doc.end()

    } catch (err) {
        res.status(500).json({ success: false, message: err.message })
    }
}

// ═══════════════════════════════════════════════════════════
// 2. EXPORT AFFECTATIONS — EXCEL
// GET /api/exports/affectations/excel
// ═══════════════════════════════════════════════════════════
const exportAffectationsExcel = async (req, res) => {
    try {
        const groupes = await exportService.getDonneesAffectations()
        const { rows, maxEtudiants } = buildAffectationsParEncadrant(groupes)
        const filiereColorMap = buildFiliereColorMap(rows)

        if (assertRowsForExport(
            res,
            rows,
            "Aucune affectation encadrant a exporter. Lance d'abord l'affectation des encadrants.",
            { total_affectations: 0, action_requise: 'generer_affectations' }
        )) return

        const wb = new ExcelJS.Workbook()
        wb.creator = 'ENSAH PFE App'
        const ws = wb.addWorksheet('Affectation encadrants')

        const totalCols = 2 + (maxEtudiants * 2)

        ws.mergeCells(1, 1, 1, totalCols)
        ws.getCell(1, 1).value = "Ecole Nationale des Sciences Appliquées - Al Hoceima\nDépartement Mathématiques et Informatique\nAffectation des Encadrants de Projet de Fin d'Etude\nAnnée Universitaire " + ACADEMIC_YEAR
        ws.getCell(1, 1).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
        ws.getCell(1, 1).font = { bold: true, size: 14 }
        ws.getRow(1).height = 72

        ws.mergeCells(3, 1, 3, 2)
        ws.getCell(3, 1).value = 'Encadrant'
        ws.mergeCells(3, 3, 3, totalCols)
        ws.getCell(3, 3).value = 'Etudiants encadrés'
        for (let c = 1; c <= totalCols; c++) styleHeader(ws.getCell(3, c), 'FF00B0F0')

        const headers = ['Nom', 'Prénom']
        for (let i = 1; i <= maxEtudiants; i++) {
            headers.push(`Etudiant ${i} Nom`, `Etudiant ${i} Prénom`)
        }
        ws.addRow(headers)
        for (let c = 1; c <= totalCols; c++) {
            const cell = ws.getCell(4, c)
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } }
            cell.font = { bold: true, italic: true }
            cell.alignment = { horizontal: 'center', vertical: 'middle' }
            cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } }
        }

        ws.columns = [
            { width: 18 },
            { width: 18 },
            ...Array.from({ length: maxEtudiants * 2 }, () => ({ width: 18 }))
        ]

        for (const row of rows) {
            const enc = fullNameParts(row.encadrant)
            const vals = [enc.nom.toUpperCase(), enc.prenom]
            for (let i = 0; i < maxEtudiants; i++) {
                const e = row.etudiants[i] || {}
                vals.push(clean(e.nom).toUpperCase(), clean(e.prenom))
            }
            const excelRow = ws.addRow(vals)
            excelRow.height = 20
            excelRow.eachCell((cell, colNumber) => {
                let bg = 'FFFFFFFF'
                if (colNumber >= 3) {
                    const studentIndex = Math.floor((colNumber - 3) / 2)
                    const e = row.etudiants[studentIndex]
                    bg = getFiliereColor(e?.filiere, filiereColorMap).replace('#', 'FF')
                }
                styleData(cell, bg)
                if (colNumber <= 2) cell.font = { bold: true, size: 10 }
            })
        }

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        res.setHeader('Content-Disposition', 'attachment; filename="Affectation_des_encadrants_PFE.xlsx"')
        await wb.xlsx.write(res)
        res.end()

    } catch (err) {
        res.status(500).json({ success: false, message: err.message })
    }
}

// ═══════════════════════════════════════════════════════════
// 3. EXPORT PLANNING — PDF
// GET /api/exports/planning/pdf
// ═══════════════════════════════════════════════════════════
const exportPlanningPDF = async (req, res) => {
    try {
        const soutenances = await exportService.getDonneesPlanning()
        const rows = buildPlanningRows(soutenances)

        if (await assertPlanningCompletPourExport(res, rows)) return

        const doc = new PDFDocument({ size: 'A3', layout: 'landscape', margin: 8 })

        res.setHeader('Content-Type', 'application/pdf')
        res.setHeader('Content-Disposition', 'attachment; filename="Planning_des_soutenances_PFE.pdf"')
        doc.pipe(res)

        const x0 = 5
        const tableY = 130
        const rowUnitH = 18
        const headH = 24
        const widths = [30, 210, 210, 210, 90, 55, 60, 145, 120, 50]
        const headers = ['ID', 'Encadrant', 'Membre de jury 1', 'Membre de jury 2', 'Date', 'Heure', 'Salle', "Nom d'étudiant", "Prénom d'étudiant", 'Filière']

        function drawPlanningHeader() {
            doc.fillColor('#000000')
            doc.font('Helvetica-Bold').fontSize(18)
               .text('Ecole Nationale des Sciences Appliquées - Al Hoceima', 0, 45, { width: doc.page.width, align: 'center' })
            doc.font('Helvetica-Bold').fontSize(15)
               .text('Département Mathématiques et Informatique', 0, 70, { width: doc.page.width, align: 'center' })
            doc.font('Helvetica').fontSize(13)
               .text("Planning des soutenances des Projets de Fin d'Etude", 0, 95, { width: doc.page.width, align: 'center' })
            doc.font('Helvetica-Oblique').fontSize(13)
               .text('(Première Session)', 0, 113, { width: doc.page.width, align: 'center' })
            doc.font('Helvetica').fontSize(12)
               .text(`Année Universitaire ${ACADEMIC_YEAR}`, 0, 130 - 1, { width: doc.page.width, align: 'center' })

            let x = x0
            for (let i = 0; i < headers.length; i++) {
                drawCell(doc, x, tableY + 20, widths[i], headH, headers[i], {
                    fill: '#000000', color: '#FFFFFF', font: 'Helvetica-Bold', size: 9, align: 'center'
                })
                x += widths[i]
            }
        }

        drawPlanningHeader()
        let y = tableY + 20 + headH

        for (const row of rows) {
            const studentsCount = Math.max(1, row.etudiants.length)
            const h = studentsCount * rowUnitH

            if (y + h > doc.page.height - 18) {
                doc.addPage()
                drawPlanningHeader()
                y = tableY + 20 + headH
            }

            const encBg = professorColor(row.encadrant)
            const j1Bg = professorColor(row.jury1)
            const j2Bg = professorColor(row.jury2)

            let x = x0
            drawCell(doc, x, y, widths[0], h, row.id, { fill: '#FFFFFF', font: 'Helvetica-Bold', size: 8, align: 'center' })
            x += widths[0]
            drawCell(doc, x, y, widths[1], h, row.encadrant, { fill: encBg, font: 'Helvetica-Bold', size: 8 })
            x += widths[1]
            drawCell(doc, x, y, widths[2], h, row.jury1, { fill: j1Bg, font: 'Helvetica-Bold', size: 8 })
            x += widths[2]
            drawCell(doc, x, y, widths[3], h, row.jury2, { fill: j2Bg, font: 'Helvetica-Bold', size: 8 })
            x += widths[3]
            drawCell(doc, x, y, widths[4], h, row.date, { fill: '#FFFF00', font: 'Helvetica-Bold', size: 8, align: 'center' })
            x += widths[4]
            drawCell(doc, x, y, widths[5], h, row.heure, { fill: '#FFFF00', font: 'Helvetica-Bold', size: 8, align: 'center' })
            x += widths[5]
            drawCell(doc, x, y, widths[6], h, row.salle, { fill: '#FFFFFF', font: 'Helvetica-Bold', size: 8, align: 'center' })
            x += widths[6]

            // Colonnes étudiant : une sous-ligne par étudiant du groupe/binôme
            for (let i = 0; i < studentsCount; i++) {
                const e = row.etudiants[i] || {}
                const yy = y + i * rowUnitH
                const stBg = i % 2 === 0 ? '#DDEBF7' : '#E2F0D9'
                drawCell(doc, x, yy, widths[7], rowUnitH, clean(e.nom).toUpperCase(), { fill: stBg, size: 8 })
                drawCell(doc, x + widths[7], yy, widths[8], rowUnitH, clean(e.prenom), { fill: stBg, size: 8 })
                drawCell(doc, x + widths[7] + widths[8], yy, widths[9], rowUnitH, normalizeFiliere(e.filiere), { fill: stBg, size: 8, align: 'center' })
            }

            y += h
        }

        doc.end()

    } catch (err) {
        res.status(500).json({ success: false, message: err.message })
    }
}

// ═══════════════════════════════════════════════════════════
// 4. EXPORT PLANNING — EXCEL
// GET /api/exports/planning/excel
// ═══════════════════════════════════════════════════════════
const exportPlanningExcel = async (req, res) => {
    try {
        const soutenances = await exportService.getDonneesPlanning()
        const rows = buildPlanningRows(soutenances)

        if (await assertPlanningCompletPourExport(res, rows)) return

        const wb = new ExcelJS.Workbook()
        wb.creator = 'ENSAH PFE App'
        const ws = wb.addWorksheet('Planning soutenances')

        ws.mergeCells('A1:J1')
        ws.getCell('A1').value = "Ecole Nationale des Sciences Appliquées - Al Hoceima\nDépartement Mathématiques et Informatique\nPlanning des soutenances des Projets de Fin d'Etude\n(Première Session)\nAnnée Universitaire " + ACADEMIC_YEAR
        ws.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
        ws.getCell('A1').font = { bold: true, size: 14 }
        ws.getRow(1).height = 86

        const headers = ['ID', 'Encadrant', 'Membre de jury 1', 'Membre de jury 2', 'Date', 'Heure', 'Salle', "Nom d'étudiant", "Prénom d'étudiant", 'Filière']
        ws.addRow(headers)
        ws.getRow(2).eachCell(c => styleHeader(c, 'FF000000'))

        ws.columns = [
            { width: 6 }, { width: 28 }, { width: 28 }, { width: 28 }, { width: 14 },
            { width: 10 }, { width: 10 }, { width: 24 }, { width: 22 }, { width: 10 }
        ]

        for (const row of rows) {
            for (const e of row.etudiants) {
                const excelRow = ws.addRow([
                    row.id,
                    row.encadrant,
                    row.jury1,
                    row.jury2,
                    row.date,
                    row.heure,
                    row.salle,
                    clean(e.nom).toUpperCase(),
                    clean(e.prenom),
                    normalizeFiliere(e.filiere)
                ])
                excelRow.height = 20
                excelRow.eachCell((cell, colNumber) => {
                    let bg = 'FFFFFFFF'
                    if (colNumber === 2) bg = professorColor(row.encadrant).replace('#', 'FF')
                    if (colNumber === 3) bg = professorColor(row.jury1).replace('#', 'FF')
                    if (colNumber === 4) bg = professorColor(row.jury2).replace('#', 'FF')
                    if (colNumber === 5 || colNumber === 6) bg = 'FFFFFF00'
                    if (colNumber >= 8) bg = 'FFDDEBF7'
                    styleData(cell, bg)
                    if (colNumber <= 7) cell.font = { bold: true, size: 10 }
                })
            }
        }

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        res.setHeader('Content-Disposition', 'attachment; filename="Planning_des_soutenances_PFE.xlsx"')
        await wb.xlsx.write(res)
        res.end()

    } catch (err) {
        res.status(500).json({ success: false, message: err.message })
    }
}

// ═══════════════════════════════════════════════════════════
// 5. EXPORT PVs — ZIP groupé par encadrant
// GET /api/exports/pvs/zip
//
// Important : le ZIP principal ne met plus tous les PDFs à la racine.
// Il crée un dossier par encadrant, puis place les PVs de ses étudiants
// à l'intérieur du dossier correspondant. C'est la forme demandée pour
// faciliter l'impression et la distribution aux encadrants.
// ═══════════════════════════════════════════════════════════
const exportPVsZip = async (req, res) => {
    return exportPVsParEncadrant(req, res)
}

// ═══════════════════════════════════════════════════════════
// 6. EXPORT PVs CLASSÉS PAR ENCADRANT — ZIP de dossiers
// GET /api/exports/pvs/par-encadrant
// ═══════════════════════════════════════════════════════════
const exportPVsParEncadrant = async (req, res) => {
    try {
        const parEncadrant = await exportService.getDonneesPVsParEncadrant()

        const totalPvs = parEncadrant.reduce((sum, groupe) => sum + (groupe.pvs?.length || 0), 0)
        if (await assertPlanningCompletPourExport(res, Array.from({ length: totalPvs }))) return

        if (totalPvs === 0) {
            return exportPrerequisiteError(
                res,
                "Aucun PV a exporter. Les PVs sont generes a partir des soutenances planifiees : genere d'abord le planning.",
                { total_pvs: 0, action_requise: 'generer_planning' }
            )
        }

        res.setHeader('Content-Type', 'application/zip')
        res.setHeader('Content-Disposition', 'attachment; filename="Fiches_Evaluation_PFE_par_encadrant.zip"')

        const archive = archiver('zip', { zlib: { level: 9 } })
        archive.pipe(res)

        // Trier les dossiers par nom d'encadrant pour avoir un ZIP propre.
        const groupesTries = [...parEncadrant].sort((a, b) => {
            const aa = `${clean(a.encadrant.nom)} ${clean(a.encadrant.prenom)}`.toLowerCase()
            const bb = `${clean(b.encadrant.nom)} ${clean(b.encadrant.prenom)}`.toLowerCase()
            return aa.localeCompare(bb)
        })

        for (let index = 0; index < groupesTries.length; index++) {
            const groupe = groupesTries[index]
            const encNom = clean(groupe.encadrant.nom).toUpperCase()
            const encPrenom = clean(groupe.encadrant.prenom)

            // Exemple : 01_BADI_Imad/
            const dossier = `${String(index + 1).padStart(2, '0')}_${safeFilename(encNom)}_${safeFilename(encPrenom)}`

            const pvsTries = [...groupe.pvs].sort((a, b) => {
                const aa = `${clean(a.etudiant.nom)} ${clean(a.etudiant.prenom)}`.toLowerCase()
                const bb = `${clean(b.etudiant.nom)} ${clean(b.etudiant.prenom)}`.toLowerCase()
                return aa.localeCompare(bb)
            })

            for (const pv of pvsTries) {
                const pdfBuffer = await genererPVPDF(pv)
                const nomFichier = [
                    dossier,
                    `Fiche_Evaluation_PFE_${safeFilename(pv.etudiant.nom)}_${safeFilename(pv.etudiant.prenom)}.pdf`
                ].join('/')

                archive.append(pdfBuffer, { name: nomFichier })
            }
        }

        await archive.finalize()

    } catch (err) {
        res.status(500).json({ success: false, message: err.message })
    }
}

// ─────────────────────────────────────────────────────────────
// PV / Fiche d'évaluation : forme strictement proche du DOCX modèle
// ─────────────────────────────────────────────────────────────
function dottedLine(doc, x1, y, x2) {
    doc.save()
    doc.moveTo(x1, y).lineTo(x2, y).dash(2, { space: 3 }).strokeColor('#000000').lineWidth(0.7).stroke()
    doc.undash()
    doc.restore()
}

function genererPVPDF(pv) {
    return new Promise((resolve, reject) => {
        const chunks = []
        const doc = new PDFDocument({ margin: 45, size: 'A4' })

        doc.on('data', chunk => chunks.push(chunk))
        doc.on('end', () => resolve(Buffer.concat(chunks)))
        doc.on('error', err => reject(err))

        const pageW = doc.page.width
        const left = 60
        const right = 555

        doc.fillColor('#000000')
        doc.font('Helvetica-Bold').fontSize(12)
           .text('UNIVERSITE ABDELMALEK ESSAADI', 0, 48, { width: pageW, align: 'center' })
        doc.font('Helvetica').fontSize(10.5)
           .text("Ecole Nationale des Sciences Appliquées d'Al-Hoceima - Maroc", 0, 66, { width: pageW, align: 'center' })
        doc.font('Helvetica').fontSize(10.5)
           .text('Département de Mathématiques et Informatique', 0, 112, { width: pageW, align: 'center' })
        doc.font('Helvetica-Bold').fontSize(12.5)
           .text("Fiche d'évaluation du Projet de Fin d'Étude", 0, 132, { width: pageW, align: 'center' })
        doc.font('Helvetica').fontSize(10.5)
           .text(`Année Universitaire : ${ACADEMIC_YEAR.replace('/', '-')}`, 0, 153, { width: pageW, align: 'center' })

        function writeLabel(text, y, x = left) {
            doc.font('Helvetica').fontSize(10.5).fillColor('#000000').text(text, x, y, { lineBreak: false })
        }
        function writeBulletField(labelText, value, y, lineX = 85, lineW = 455) {
            writeLabel(labelText, y)
            doc.font('Helvetica').fontSize(10.5).text('·', lineX - 16, y + 18, { lineBreak: false })
            dottedLine(doc, lineX, y + 32, lineX + lineW)
            doc.font('Helvetica-Bold').fontSize(10.5)
               .text(clean(value), lineX + 5, y + 17, { width: lineW - 10, height: 16 })
        }

        writeBulletField("Nom - Prénom de l'élève ingénieur :", `${clean(pv.etudiant.nom).toUpperCase()} ${clean(pv.etudiant.prenom)}`, 198)

        writeLabel('Filière :', 255)
        // Cases à cocher après impression : on n'écrit pas automatiquement la filière
        // pour éviter la duplication du nom de filière dans la fiche.
        doc.rect(128, 256, 9, 9).strokeColor('#000000').lineWidth(0.8).stroke()
        doc.font('Helvetica').fontSize(10.5).text('Ingénierie des Données', 143, 253, { lineBreak: false })
        doc.rect(345, 256, 9, 9).strokeColor('#000000').lineWidth(0.8).stroke()
        doc.font('Helvetica').fontSize(10.5).text('TDIA', 360, 253, { lineBreak: false })

        writeBulletField('Intitulé du rapport :', clean(pv.sujet, ''), 286)
        writeBulletField("L'encadrant (e) interne:", `Pr. ${fullName(pv.encadrant.prenom, pv.encadrant.nom)}`, 342)

        writeLabel('Membres du jury :', 398)
        const juryLines = [
            { nom: `Pr. ${fullName(pv.encadrant.prenom, pv.encadrant.nom)}`, role: 'Président' },
            { nom: `Pr. ${fullName(pv.jury_1.prenom, pv.jury_1.nom)}`, role: 'Rapporteur' },
            { nom: `Pr. ${fullName(pv.jury_2.prenom, pv.jury_2.nom)}`, role: 'Rapporteur' }
        ]
        let jy = 423
        for (const j of juryLines) {
            doc.font('Helvetica').fontSize(10.5).text('· Pr.', 85, jy, { lineBreak: false })
            dottedLine(doc, 127, jy + 13, 330)
            doc.font('Helvetica-Bold').fontSize(10.5)
               .text(j.nom.replace(/^Pr\.\s*Pr\.\s*/, 'Pr. '), 127, jy - 1, { width: 200, height: 14 })
            doc.font('Helvetica').fontSize(10.5).text(j.role, 365, jy, { width: 150, height: 14 })
            jy += 25
        }

        doc.font('Helvetica').fontSize(10.5)
           .text("Note du Contenu (En prenant en compte l'appréciation de l'entreprise)", left, 508)
        doc.font('Helvetica-Bold').fontSize(11).text('C  =', 92, 534, { lineBreak: false })
        dottedLine(doc, 140, 548, 260)

        doc.font('Helvetica-Bold').fontSize(11).text('Note du Mémoire', left, 570)
        doc.text('M  =', 92, 594, { lineBreak: false })
        dottedLine(doc, 140, 608, 260)

        doc.font('Helvetica-Bold').fontSize(11).text('Note de la Soutenance', left, 630)
        doc.text('S  =', 92, 654, { lineBreak: false })
        dottedLine(doc, 140, 668, 260)

        // Bloc moyenne comme dans le modèle
        doc.rect(210, 670, 260, 28).strokeColor('#000000').lineWidth(0.8).stroke()
        doc.font('Helvetica-Bold').fontSize(11).text('MOYENNE', 210, 679, { width: 260, align: 'center' })
        doc.font('Helvetica-Bold').fontSize(10.5)
           .text('Moyenne   = C * 0,5 + M * 0,2 + S * 0,3  =', 95, 710)
        dottedLine(doc, 392, 723, 515)

        doc.font('Helvetica').fontSize(10.5).text('Le :', left, 742, { lineBreak: false })
        dottedLine(doc, 105, 755, 235)

        doc.font('Helvetica').fontSize(10.5).text('Signature des membres du jury :', left, 778)
        doc.text('Pr.', left, 806, { lineBreak: false })
        dottedLine(doc, 85, 819, 180)
        doc.text('Pr.', 240, 806, { lineBreak: false })
        dottedLine(doc, 265, 819, 370)
        doc.text('Pr.', 430, 806, { lineBreak: false })
        dottedLine(doc, 455, 819, right)

        doc.end()
    })
}

module.exports = {
    exportAffectationsPDF,
    exportAffectationsExcel,
    exportPlanningPDF,
    exportPlanningExcel,
    exportPVsZip,
    exportPVsParEncadrant,
}
