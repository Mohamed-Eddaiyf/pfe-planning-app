import { escapeHtml, safeCount } from './helpers.js'

export function loadingHtml() {
  return '<div class="empty">Chargement...</div>'
}

export function errorHtml(error) {
  return `
    <section class="card">
      <h3>Impossible de charger cette page</h3>
      <p class="muted">Vérifie que le backend et MySQL sont lancés.</p>
      <pre class="json-box">${escapeHtml(error?.message || error)}</pre>
    </section>
  `
}

export function statCard(label, value, icon = '') {
  return `
    <article class="card stat">
      <div class="stat-icon">${escapeHtml(icon)}</div>
      <div>
        <div class="stat-value">${safeCount(value)}</div>
        <div class="stat-label">${escapeHtml(label)}</div>
      </div>
    </article>
  `
}

export function badge(children, type = 'info') {
  return `<span class="badge ${escapeHtml(type)}">${escapeHtml(children)}</span>`
}

export function field(label, innerHtml, full = false) {
  return `
    <div class="field ${full ? 'full' : ''}">
      <label>${escapeHtml(label)}</label>
      ${innerHtml}
    </div>
  `
}

export function textInput({ name, type = 'text', placeholder = '', required = false, value = '' }) {
  return `<input name="${escapeHtml(name)}" type="${escapeHtml(type)}" placeholder="${escapeHtml(placeholder)}" ${required ? 'required' : ''} value="${escapeHtml(value)}" />`
}

export function selectInput({ name, options, required = false, value = undefined }) {
  return `
    <select name="${escapeHtml(name)}" ${required ? 'required' : ''}>
      ${options.map((option) => `<option value="${escapeHtml(option.value)}" ${value !== undefined && String(value) === String(option.value) ? 'selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}
    </select>
  `
}

export function formCard({ title, subtitle = '', className = '', buttonLabel = 'Enregistrer', formId, children }) {
  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h3>${escapeHtml(title)}</h3>
          ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
        </div>
      </div>
      <form id="${escapeHtml(formId)}" class="form-grid ${escapeHtml(className)}">
        ${children}
        <button class="btn primary" type="submit">${escapeHtml(buttonLabel)}</button>
      </form>
    </section>
  `
}

export function dataTable({ columns, rows, actions, emptyText = 'Aucune donnée à afficher pour le moment.' }) {
  if (!rows || rows.length === 0) return `<div class="empty">${escapeHtml(emptyText)}</div>`

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            ${columns.map((col) => `<th>${escapeHtml(col.label)}</th>`).join('')}
            ${actions ? '<th>Actions</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${rows.map((row, index) => `
            <tr>
              ${columns.map((col) => `<td>${col.render ? col.render(row, index) : escapeHtml(row[col.key] ?? '')}</td>`).join('')}
              ${actions ? `<td class="actions">${actions(row, index)}</td>` : ''}
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `
}

export function deleteButton(endpoint, message, label = 'Supprimer') {
  return `<button class="btn small danger" type="button" data-delete-endpoint="${escapeHtml(endpoint)}" data-delete-message="${escapeHtml(message)}">${escapeHtml(label)}</button>`
}

export function downloadButton(endpoint, label) {
  return `<button class="btn primary" type="button" data-download-endpoint="${escapeHtml(endpoint)}">${escapeHtml(label)}</button>`
}

export function importCard({ title, subtitle, button, formId, featured = false, children = '' }) {
  return `
    <article class="card import-card ${featured ? 'featured' : ''}">
      <div class="import-card-head">
        <div>
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(subtitle)}</p>
        </div>
      </div>
      <form id="${escapeHtml(formId)}" class="upload-form">
        ${children}
        ${field('Fichier Excel/CSV', '<input name="file" type="file" accept=".xlsx,.xls,.csv" required />', true)}
        <button class="btn success full-button" type="submit">${escapeHtml(button)}</button>
      </form>
    </article>
  `
}
