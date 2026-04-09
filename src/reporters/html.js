'use strict';

/**
 * html.js — Self-contained HTML report generator
 *
 * Generates a single .html file with:
 *  - UniCredit brand styling
 *  - Summary dashboard cards
 *  - Filterable/searchable findings table
 *  - Print-to-PDF button (uses browser's Ctrl+P)
 *  - Zero external dependencies at runtime
 */

const fs   = require('fs');
const path = require('path');

const SEVERITY_ORDER = { CRITICAL: 5, HIGH: 4, MEDIUM: 3, LOW: 2, INFO: 1 };

function generateHTML(findings, files, rules, meta, projectPath, outputPath) {
  const html = buildHTML(findings, files, rules, meta, projectPath);
  fs.writeFileSync(outputPath, html, 'utf8');
}

// ─── Main HTML builder ───────────────────────────────────────────────────────

function buildHTML(findings, files, rules, meta, projectPath) {
  const ts = new Date().toLocaleString('it-IT', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit'
  });

  const stats = computeStats(findings, files);
  const findingsJson = JSON.stringify(findings.map(f => ({
    ruleId:         f.ruleId,
    category:       f.category,
    severity:       f.severity,
    ruleName:       f.ruleName,
    relativePath:   f.relativePath,
    lineNumber:     f.lineNumber,
    lineContent:    f.lineContent,
    message:        f.message,
    recommendation: f.recommendation,
    compliance:     (f.compliance || []).join(', ')
  })));

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>UniCredit — Angular 21 Code Review Report</title>
<style>
  /* ── Base ── */
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --uc-red:     #E3001B;
    --uc-dark:    #1B1B1B;
    --uc-light:   #F8F8F8;
    --uc-border:  #DEDEDE;
    --sev-crit:   #C00000;
    --sev-high:   #E84545;
    --sev-med:    #E87D00;
    --sev-low:    #D4A800;
    --sev-info:   #0070C0;
  }
  body {
    font-family: 'Segoe UI', Arial, sans-serif;
    font-size: 13px;
    color: var(--uc-dark);
    background: var(--uc-light);
    line-height: 1.5;
  }

  /* ── Header ── */
  .header {
    background: var(--uc-red);
    color: #fff;
    padding: 20px 32px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .header-logo { font-size: 28px; font-weight: 900; letter-spacing: -1px; }
  .header-logo span { opacity: 0.7; font-weight: 300; }
  .header-meta { text-align: right; font-size: 11px; opacity: 0.9; line-height: 1.8; }
  .header-meta strong { font-size: 14px; display: block; opacity: 1; }

  /* ── Main layout ── */
  .container { max-width: 1600px; margin: 0 auto; padding: 24px 32px; }

  /* ── Summary cards ── */
  .cards { display: flex; flex-wrap: wrap; gap: 14px; margin-bottom: 28px; }
  .card {
    flex: 1 1 130px;
    background: #fff;
    border: 1px solid var(--uc-border);
    border-top: 4px solid var(--uc-border);
    border-radius: 6px;
    padding: 16px 20px;
    text-align: center;
  }
  .card.critical { border-top-color: var(--sev-crit); }
  .card.high     { border-top-color: var(--sev-high); }
  .card.medium   { border-top-color: var(--sev-med); }
  .card.low      { border-top-color: var(--sev-low); }
  .card.info     { border-top-color: var(--sev-info); }
  .card.total    { border-top-color: var(--uc-dark); }
  .card-number { font-size: 36px; font-weight: 700; line-height: 1; }
  .card.critical .card-number { color: var(--sev-crit); }
  .card.high     .card-number { color: var(--sev-high); }
  .card.medium   .card-number { color: var(--sev-med); }
  .card.low      .card-number { color: var(--sev-low); }
  .card.info     .card-number { color: var(--sev-info); }
  .card.total    .card-number { color: var(--uc-dark); }
  .card-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #666; margin-top: 6px; }
  .card-sub   { font-size: 10px; color: #999; margin-top: 3px; }

  /* ── Section headings ── */
  .section-title {
    font-size: 15px;
    font-weight: 700;
    color: var(--uc-dark);
    margin-bottom: 14px;
    padding-bottom: 8px;
    border-bottom: 2px solid var(--uc-red);
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .section-title .count-badge {
    background: var(--uc-red);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 12px;
  }

  /* ── Controls ── */
  .controls {
    background: #fff;
    border: 1px solid var(--uc-border);
    border-radius: 6px;
    padding: 16px 20px;
    margin-bottom: 20px;
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    align-items: flex-end;
  }
  .control-group { display: flex; flex-direction: column; gap: 5px; }
  .control-group label { font-size: 11px; font-weight: 600; color: #555; text-transform: uppercase; letter-spacing: 0.4px; }
  .control-group select,
  .control-group input {
    padding: 7px 10px;
    border: 1px solid var(--uc-border);
    border-radius: 4px;
    font-size: 13px;
    color: var(--uc-dark);
    background: #fff;
    min-width: 150px;
  }
  .control-group input { min-width: 240px; }
  .btn {
    padding: 8px 18px;
    border-radius: 4px;
    border: none;
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
    transition: background 0.15s;
  }
  .btn-primary { background: var(--uc-red); color: #fff; }
  .btn-primary:hover { background: #b50015; }
  .btn-secondary { background: var(--uc-dark); color: #fff; }
  .btn-secondary:hover { background: #333; }
  .btn-outline { background: #fff; color: var(--uc-dark); border: 1px solid var(--uc-border); }
  .btn-outline:hover { background: #f0f0f0; }
  .results-count { font-size: 12px; color: #666; align-self: center; margin-left: auto; }

  /* ── Table ── */
  .table-wrapper { overflow-x: auto; }
  table {
    width: 100%;
    border-collapse: collapse;
    background: #fff;
    border: 1px solid var(--uc-border);
    border-radius: 6px;
    overflow: hidden;
  }
  thead tr {
    background: var(--uc-dark);
    color: #fff;
  }
  th {
    padding: 10px 12px;
    text-align: left;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    cursor: pointer;
    white-space: nowrap;
    user-select: none;
  }
  th:hover { background: #333; }
  th.sort-asc::after  { content: ' ↑'; }
  th.sort-desc::after { content: ' ↓'; }
  td {
    padding: 9px 12px;
    border-bottom: 1px solid #f0f0f0;
    vertical-align: top;
    font-size: 12px;
  }
  tr:last-child td   { border-bottom: none; }
  tr:hover td        { background: #fafafa; }
  tr.hidden          { display: none; }

  /* ── Severity badges ── */
  .badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 10px;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    white-space: nowrap;
  }
  .badge-CRITICAL { background: var(--sev-crit); color: #fff; }
  .badge-HIGH     { background: var(--sev-high); color: #fff; }
  .badge-MEDIUM   { background: var(--sev-med); color: #fff; }
  .badge-LOW      { background: var(--sev-low); color: #333; }
  .badge-INFO     { background: var(--sev-info); color: #fff; }

  /* ── Category badges ── */
  .cat-badge {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 3px;
    font-size: 10px;
    font-weight: 600;
    white-space: nowrap;
    border: 1px solid currentColor;
  }
  .cat-Security            { color: #C00000; }
  .cat-Performance         { color: #0070C0; }
  .cat-Error\\ Handling    { color: #7030A0; }
  .cat-Maintainability     { color: #375623; }
  .cat-Angular\\ 21        { color: #E84545; }
  .cat-Banking\\ Compliance{ color: #833C00; }

  /* ── Code snippet ── */
  .code-snippet {
    font-family: 'Consolas', 'Courier New', monospace;
    font-size: 11px;
    background: #F4F4F4;
    padding: 3px 7px;
    border-radius: 3px;
    border-left: 3px solid var(--uc-border);
    max-width: 380px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    display: block;
    color: #444;
  }
  .code-snippet.crit { border-left-color: var(--sev-crit); }
  .code-snippet.high { border-left-color: var(--sev-high); }
  .code-snippet.med  { border-left-color: var(--sev-med); }

  /* ── File path ── */
  .filepath { font-family: monospace; font-size: 11px; color: #555; word-break: break-all; max-width: 260px; }
  .line-num { color: #999; font-size: 10px; }

  /* ── Recommendation expand ── */
  .rec-text { color: #444; font-size: 11px; max-width: 280px; }
  .compliance-list { font-size: 10px; color: #888; }

  /* ── Empty state ── */
  .empty-state { text-align: center; padding: 40px; color: #999; }
  .empty-state h3 { font-size: 18px; margin-bottom: 8px; }

  /* ── Footer ── */
  .footer {
    margin-top: 40px;
    padding: 20px 32px;
    background: var(--uc-dark);
    color: #aaa;
    font-size: 11px;
    text-align: center;
  }
  .footer strong { color: #fff; }

  /* ── Print styles ── */
  @media print {
    .controls, .btn, .no-print { display: none !important; }
    body { background: white; font-size: 11px; }
    .header { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .badge  { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .cards  { display: none; }
    table { font-size: 10px; }
    td, th { padding: 5px 7px; }
    .code-snippet { font-size: 9px; }
    .filepath { font-size: 9px; }
    tr.hidden { display: none !important; }
  }
</style>
</head>
<body>

<!-- ── Header ─────────────────────────────────────────────────────────────── -->
<div class="header">
  <div>
    <div class="header-logo">Uni<span>Credit</span></div>
    <div style="font-size:12px; opacity:0.85; margin-top:4px;">Angular 21 — Static Code Review Report</div>
  </div>
  <div class="header-meta">
    <strong>Code Review Report</strong>
    Generated: ${escHtml(ts)}<br>
    Project: ${escHtml(path.basename(projectPath))}<br>
    Files analysed: ${files.length} &nbsp;|&nbsp; Total findings: ${findings.length}
  </div>
</div>

<!-- ── Main content ────────────────────────────────────────────────────────── -->
<div class="container">

  <!-- ── Summary cards ── -->
  <div class="cards">
    <div class="card total">
      <div class="card-number">${findings.length}</div>
      <div class="card-label">Total Findings</div>
      <div class="card-sub">${files.length} files scanned</div>
    </div>
    <div class="card critical">
      <div class="card-number">${stats.CRITICAL}</div>
      <div class="card-label">Critical</div>
      <div class="card-sub">Block merge</div>
    </div>
    <div class="card high">
      <div class="card-number">${stats.HIGH}</div>
      <div class="card-label">High</div>
      <div class="card-sub">Fix before release</div>
    </div>
    <div class="card medium">
      <div class="card-number">${stats.MEDIUM}</div>
      <div class="card-label">Medium</div>
      <div class="card-sub">Fix this sprint</div>
    </div>
    <div class="card low">
      <div class="card-number">${stats.LOW}</div>
      <div class="card-label">Low</div>
      <div class="card-sub">Fix when possible</div>
    </div>
    <div class="card info">
      <div class="card-number">${stats.INFO}</div>
      <div class="card-label">Info</div>
      <div class="card-sub">Awareness</div>
    </div>
  </div>

  <!-- ── Controls ── -->
  <div class="controls no-print">
    <div class="control-group">
      <label>Severity</label>
      <select id="filterSeverity" onchange="applyFilters()">
        <option value="">All severities</option>
        <option value="CRITICAL">Critical</option>
        <option value="HIGH">High</option>
        <option value="MEDIUM">Medium</option>
        <option value="LOW">Low</option>
        <option value="INFO">Info</option>
      </select>
    </div>
    <div class="control-group">
      <label>Category</label>
      <select id="filterCategory" onchange="applyFilters()">
        <option value="">All categories</option>
        <option value="Security">Security</option>
        <option value="Performance">Performance</option>
        <option value="Error Handling">Error Handling</option>
        <option value="Maintainability">Maintainability</option>
        <option value="Angular 21">Angular 21</option>
        <option value="Banking Compliance">Banking Compliance</option>
      </select>
    </div>
    <div class="control-group">
      <label>Search (file / rule / message)</label>
      <input type="text" id="filterSearch" placeholder="Type to search..." oninput="applyFilters()">
    </div>
    <button class="btn btn-outline" onclick="resetFilters()">Reset</button>
    <button class="btn btn-primary" onclick="window.print()">🖨 Export as PDF</button>
    <div class="results-count" id="resultsCount"></div>
  </div>

  <!-- ── Findings table ── -->
  <div class="section-title">
    Findings
    <span class="count-badge" id="shownCount">${findings.length}</span>
  </div>

  <div class="table-wrapper">
    <table id="findingsTable">
      <thead>
        <tr>
          <th onclick="sortTable(0)">Rule ID</th>
          <th onclick="sortTable(1)">Severity</th>
          <th onclick="sortTable(2)">Category</th>
          <th onclick="sortTable(3)">Rule Name</th>
          <th onclick="sortTable(4)">File</th>
          <th onclick="sortTable(5)">Line</th>
          <th>Code Snippet</th>
          <th>Message &amp; Recommendation</th>
          <th onclick="sortTable(8)">Compliance</th>
        </tr>
      </thead>
      <tbody id="findingsBody">
        ${buildTableRows(findings)}
      </tbody>
    </table>
    <div class="empty-state" id="emptyState" style="display:none;">
      <h3>No findings match your filters</h3>
      <p>Try adjusting the severity, category, or search term.</p>
    </div>
  </div>

</div><!-- end .container -->

<!-- ── Footer ─────────────────────────────────────────────────────────────── -->
<div class="footer no-print">
  <strong>UniCredit — Angular 21 Code Review Tool v1.0.0</strong> &nbsp;|&nbsp;
  Fully offline &nbsp;|&nbsp; No AI or external API calls &nbsp;|&nbsp;
  Report generated ${escHtml(ts)}
</div>

<!-- ── JavaScript ─────────────────────────────────────────────────────────── -->
<script>
const ALL_FINDINGS = ${findingsJson};

// Sorting state
let sortCol = -1, sortAsc = true;

function applyFilters() {
  const sev    = document.getElementById('filterSeverity').value;
  const cat    = document.getElementById('filterCategory').value;
  const search = document.getElementById('filterSearch').value.toLowerCase();
  const rows   = document.querySelectorAll('#findingsBody tr');

  let shown = 0;
  rows.forEach(row => {
    const ds = row.dataset;
    const sevMatch    = !sev    || ds.severity === sev;
    const catMatch    = !cat    || ds.category === cat;
    const searchMatch = !search || [
      ds.ruleid, ds.category, ds.file, ds.message, ds.rulename
    ].some(v => (v || '').toLowerCase().includes(search));

    const visible = sevMatch && catMatch && searchMatch;
    row.classList.toggle('hidden', !visible);
    if (visible) shown++;
  });

  document.getElementById('shownCount').textContent = shown;
  document.getElementById('emptyState').style.display = shown === 0 ? 'block' : 'none';
  document.querySelector('.table-wrapper table').style.display = shown === 0 ? 'none' : '';
}

function resetFilters() {
  document.getElementById('filterSeverity').value = '';
  document.getElementById('filterCategory').value = '';
  document.getElementById('filterSearch').value   = '';
  applyFilters();
}

function sortTable(colIndex) {
  const tbody = document.getElementById('findingsBody');
  const rows  = Array.from(tbody.querySelectorAll('tr'));

  if (sortCol === colIndex) {
    sortAsc = !sortAsc;
  } else {
    sortCol = colIndex;
    sortAsc = true;
  }

  rows.sort((a, b) => {
    const aText = (a.cells[colIndex] ? a.cells[colIndex].textContent : '').trim();
    const bText = (b.cells[colIndex] ? b.cells[colIndex].textContent : '').trim();
    // Numeric sort for line column
    if (colIndex === 5) {
      return sortAsc ? (+aText - +bText) : (+bText - +aText);
    }
    // Severity sort uses custom order
    if (colIndex === 1) {
      const sevOrder = { CRITICAL: 5, HIGH: 4, MEDIUM: 3, LOW: 2, INFO: 1 };
      return sortAsc
        ? (sevOrder[bText] || 0) - (sevOrder[aText] || 0)
        : (sevOrder[aText] || 0) - (sevOrder[bText] || 0);
    }
    return sortAsc ? aText.localeCompare(bText) : bText.localeCompare(aText);
  });

  rows.forEach(r => tbody.appendChild(r));

  // Update header indicators
  document.querySelectorAll('thead th').forEach((th, i) => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (i === colIndex) th.classList.add(sortAsc ? 'sort-asc' : 'sort-desc');
  });
}

// Init count
applyFilters();
</script>

</body>
</html>`;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildTableRows(findings) {
  if (findings.length === 0) return '';

  return findings.map(f => {
    const sevClass = severityClass(f.severity);
    const codeClass = ['CRITICAL','HIGH'].includes(f.severity) ? f.severity.toLowerCase() :
                       f.severity === 'MEDIUM' ? 'med' : '';
    const catClass = f.category.replace(/\s+/g, '\\ ');
    const compliance = (f.compliance || []).join(', ');

    return `<tr data-severity="${escAttr(f.severity)}" data-category="${escAttr(f.category)}" data-file="${escAttr(f.relativePath)}" data-message="${escAttr(f.message)}" data-ruleid="${escAttr(f.ruleId)}" data-rulename="${escAttr(f.ruleName)}">
      <td><code style="font-size:11px">${escHtml(f.ruleId)}</code></td>
      <td><span class="badge badge-${escHtml(f.severity)}">${escHtml(f.severity)}</span></td>
      <td><span class="cat-badge cat-${catClass}">${escHtml(f.category)}</span></td>
      <td style="font-weight:500; max-width:200px">${escHtml(f.ruleName)}</td>
      <td>
        <span class="filepath">${escHtml(f.relativePath)}</span>
        <span class="line-num">line ${f.lineNumber}</span>
      </td>
      <td style="text-align:center; font-weight:600">${f.lineNumber}</td>
      <td><span class="code-snippet ${codeClass}">${escHtml(f.lineContent || '')}</span></td>
      <td>
        <div style="font-weight:500; margin-bottom:4px; font-size:11.5px">${escHtml(f.message)}</div>
        ${f.recommendation ? `<div class="rec-text">↳ ${escHtml(f.recommendation)}</div>` : ''}
      </td>
      <td><span class="compliance-list">${escHtml(compliance)}</span></td>
    </tr>`;
  }).join('\n');
}

function computeStats(findings, files) {
  const stats = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 };
  for (const f of findings) {
    if (stats[f.severity] !== undefined) stats[f.severity]++;
  }
  return stats;
}

function severityClass(sev) {
  const map = { CRITICAL: 'crit', HIGH: 'high', MEDIUM: 'med' };
  return map[sev] || '';
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escAttr(str) {
  return String(str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

module.exports = { generateHTML };
