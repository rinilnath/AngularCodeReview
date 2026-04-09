'use strict';

/**
 * excel.js — Excel report generator
 *
 * Produces a multi-sheet .xlsx report using SheetJS (xlsx).
 * Sheets:
 *   1. Summary          — stats, severity breakdown, top affected files
 *   2. All Findings     — every finding with full details
 *   3. Security         — filtered Security findings
 *   4. Performance      — filtered Performance findings
 *   5. Error Handling   — filtered Error Handling findings
 *   6. Maintainability  — filtered Maintainability findings
 *   7. Angular 21       — filtered Angular findings
 *   8. Banking Compliance — filtered Banking findings
 *   9. Rules Reference  — all loaded rules with compliance mappings
 */

const XLSX = require('xlsx');
const path = require('path');

// ─── Severity display helpers ────────────────────────────────────────────────

const SEVERITY_ACTIONS = {
  CRITICAL: 'Block merge — fix immediately',
  HIGH:     'Fix before release',
  MEDIUM:   'Fix this sprint',
  LOW:      'Fix when possible',
  INFO:     'Team awareness only'
};

// ─── Public API ──────────────────────────────────────────────────────────────

function generateExcel(findings, files, rules, meta, outputPath) {
  const wb = XLSX.utils.book_new();
  wb.Props = {
    Title:       'UniCredit Angular 21 — Code Review Report',
    Subject:     'Static Code Analysis',
    Author:      'UniCredit Code Review Tool v1.0.0',
    CreatedDate: new Date()
  };

  // ── Sheet 1: Summary ──
  appendSheet(wb, buildSummarySheet(findings, files, meta), 'Summary');

  // ── Sheet 2: All Findings ──
  appendSheet(wb, buildFindingsSheet(findings), 'All Findings');

  // ── Sheets 3-8: Per category (only if findings exist) ──
  const categories = [
    'Security',
    'Performance',
    'Error Handling',
    'Maintainability',
    'Angular 21',
    'Banking Compliance'
  ];
  for (const cat of categories) {
    const catFindings = findings.filter(f => f.category === cat);
    if (catFindings.length > 0) {
      // Excel sheet names max 31 chars
      const sheetName = cat.length > 31 ? cat.substring(0, 31) : cat;
      appendSheet(wb, buildFindingsSheet(catFindings), sheetName);
    }
  }

  // ── Sheet 9: Rules Reference ──
  appendSheet(wb, buildRulesSheet(rules), 'Rules Reference');

  XLSX.writeFile(wb, outputPath);
}

// ─── Sheet builders ──────────────────────────────────────────────────────────

function buildSummarySheet(findings, files, meta) {
  const rows = [];
  const ts = new Date().toLocaleString('it-IT', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit'
  });

  // Title block
  rows.push(['UNICREDIT — ANGULAR 21 CODE REVIEW REPORT', '', '', '']);
  rows.push(['Generated', ts, '', '']);
  rows.push(['Project', meta.project || 'Angular 21 application', '', '']);
  rows.push(['Tool version', `v${meta.version || '1.0.0'}`, '', '']);
  rows.push(['Files analysed', files.length, '', '']);
  rows.push(['Total findings', findings.length, '', '']);
  rows.push([]);

  // ── Severity summary ──
  rows.push(['SEVERITY BREAKDOWN', '', '', '']);
  rows.push(['Severity', 'Count', '% of Total', 'Required Action']);
  const severities = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'];
  for (const sev of severities) {
    const count = findings.filter(f => f.severity === sev).length;
    const pct   = findings.length ? ((count / findings.length) * 100).toFixed(1) + '%' : '0.0%';
    rows.push([sev, count, pct, SEVERITY_ACTIONS[sev] || '']);
  }
  rows.push([]);

  // ── Category summary ──
  rows.push(['CATEGORY BREAKDOWN', '', '', '']);
  rows.push(['Category', 'Total', 'Critical', 'High']);
  const allCats = [...new Set(findings.map(f => f.category))].sort();
  for (const cat of allCats) {
    const cf  = findings.filter(f => f.category === cat);
    const cri = cf.filter(f => f.severity === 'CRITICAL').length;
    const hi  = cf.filter(f => f.severity === 'HIGH').length;
    rows.push([cat, cf.length, cri, hi]);
  }
  rows.push([]);

  // ── Top 15 most affected files ──
  rows.push(['TOP 15 MOST AFFECTED FILES', '', '', '']);
  rows.push(['File', 'Total Findings', 'Critical', 'High']);

  const fileMap = {};
  for (const f of findings) {
    if (!fileMap[f.relativePath]) {
      fileMap[f.relativePath] = { total: 0, critical: 0, high: 0 };
    }
    fileMap[f.relativePath].total++;
    if (f.severity === 'CRITICAL') fileMap[f.relativePath].critical++;
    if (f.severity === 'HIGH')     fileMap[f.relativePath].high++;
  }
  Object.entries(fileMap)
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 15)
    .forEach(([file, s]) => rows.push([file, s.total, s.critical, s.high]));

  rows.push([]);
  rows.push(['── HOW TO USE THIS REPORT ──', '', '', '']);
  rows.push(['1. CRITICAL & HIGH findings must be resolved before any release to production.', '', '', '']);
  rows.push(['2. Use // review-ignore at end of a line to suppress a specific false positive.', '', '', '']);
  rows.push(['3. Disable rules permanently by setting enabled: false in config/rules.yaml.', '', '', '']);
  rows.push(['4. Each category has its own sheet for easier triage.', '', '', '']);

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 60 }, { wch: 16 }, { wch: 14 }, { wch: 40 }];
  return ws;
}

function buildFindingsSheet(findings) {
  const headers = [
    'Rule ID',
    'Category',
    'Severity',
    'Rule Name',
    'File',
    'Line #',
    'Code Snippet',
    'Finding Message',
    'Recommendation',
    'Compliance Standards'
  ];

  const dataRows = findings.map(f => [
    f.ruleId,
    f.category,
    f.severity,
    f.ruleName,
    f.relativePath,
    f.lineNumber,
    f.lineContent,
    f.message,
    f.recommendation,
    (f.compliance || []).join(', ')
  ]);

  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);

  ws['!cols'] = [
    { wch: 12 },  // Rule ID
    { wch: 20 },  // Category
    { wch: 10 },  // Severity
    { wch: 38 },  // Rule Name
    { wch: 55 },  // File
    { wch: 8  },  // Line
    { wch: 65 },  // Code Snippet
    { wch: 55 },  // Message
    { wch: 65 },  // Recommendation
    { wch: 35 }   // Compliance
  ];

  // Freeze the header row so it stays visible when scrolling
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };

  return ws;
}

function buildRulesSheet(rules) {
  const headers = [
    'Rule ID',
    'Enabled',
    'Category',
    'Severity',
    'Rule Name',
    'Description',
    'Recommendation',
    'Compliance Standards',
    'Skip in Tests',
    'Match Mode'
  ];

  const dataRows = rules.map(r => [
    r.id,
    r.enabled !== false ? 'YES' : 'NO',
    r.category,
    r.severity,
    r.name,
    r.description,
    r.recommendation || '',
    (r.compliance || []).join(', '),
    r.skip_in_tests !== false ? 'YES' : 'NO',
    r.mode || 'line'
  ]);

  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
  ws['!cols'] = [
    { wch: 12 }, { wch: 8  }, { wch: 20 }, { wch: 10 }, { wch: 38 },
    { wch: 65 }, { wch: 65 }, { wch: 35 }, { wch: 14 }, { wch: 10 }
  ];
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };
  return ws;
}

// ─── Util ────────────────────────────────────────────────────────────────────

function appendSheet(wb, ws, name) {
  XLSX.utils.book_append_sheet(wb, ws, name);
}

module.exports = { generateExcel };
