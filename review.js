#!/usr/bin/env node
'use strict';

/**
 * UniCredit Angular 21 — Static Code Review Tool
 * ------------------------------------------------
 * Fully offline, no AI/API calls. All analysis is rule-based.
 *
 * Usage:
 *   node review.js --project /path/to/angular-app
 *   node review.js --project /path/to/angular-app --output ./reports/unicredit
 *   node review.js --project /path/to/angular-app --format excel
 *   node review.js --project /path/to/angular-app --severity HIGH
 */

const { program } = require('commander');
const path        = require('path');
const fs          = require('fs');
const chalk       = require('chalk');

const { scanProject }          = require('./src/scanner');
const { loadRules, analyzeFiles } = require('./src/rule-engine');
const { generateExcel }        = require('./src/reporters/excel');
const { generateHTML }         = require('./src/reporters/html');

const VERSION = '1.0.0';

// ─── CLI Definition ──────────────────────────────────────────────────────────

program
  .name('unicredit-review')
  .description('UniCredit Angular 21 Enterprise Code Review Tool')
  .version(VERSION)
  .requiredOption('-p, --project <path>',
    'Path to the Angular project root directory')
  .option('-c, --config <path>',
    'Path to rules YAML config file',
    path.join(__dirname, 'config', 'rules.yaml'))
  .option('-o, --output <path>',
    'Output base path (without extension). Reports are saved as <path>.xlsx and <path>.html',
    './unicredit-review-report')
  .option('-f, --format <format>',
    'Output format: excel | html | both',
    'both')
  .option('-s, --severity <level>',
    'Minimum severity level to include: CRITICAL | HIGH | MEDIUM | LOW | INFO',
    'INFO')
  .option('--no-color',
    'Disable colored terminal output')
  .addHelpText('after', `
Examples:
  node review.js --project ./my-app
  node review.js --project ./my-app --severity HIGH --format excel
  node review.js --project ./my-app --output ./reports/sprint-42 --format both
  node review.js --project ./my-app --config ./custom-rules.yaml
`);

program.parse(process.argv);
const opts = program.opts();

// ─── Severity helpers ────────────────────────────────────────────────────────

const SEVERITY_ORDER = { CRITICAL: 5, HIGH: 4, MEDIUM: 3, LOW: 2, INFO: 1 };

const SEVERITY_COLOR = {
  CRITICAL: chalk.bgRed.white.bold,
  HIGH:     chalk.red.bold,
  MEDIUM:   chalk.yellow.bold,
  LOW:      chalk.cyan,
  INFO:     chalk.gray
};

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  printBanner();

  // Validate project path
  const projectPath = path.resolve(opts.project);
  if (!fs.existsSync(projectPath)) {
    console.error(chalk.red(`\n✗  Project path not found: ${projectPath}\n`));
    process.exit(1);
  }

  // Validate format option
  const validFormats = ['excel', 'html', 'both'];
  if (!validFormats.includes(opts.format)) {
    console.error(chalk.red(`\n✗  Invalid format: "${opts.format}". Use: excel | html | both\n`));
    process.exit(1);
  }

  // Load rules
  const configPath = path.resolve(opts.config);
  if (!fs.existsSync(configPath)) {
    console.error(chalk.red(`\n✗  Config file not found: ${configPath}\n`));
    process.exit(1);
  }

  console.log(chalk.cyan(`► Loading rules         : ${configPath}`));
  let rules, settings, meta;
  try {
    ({ rules, settings, meta } = loadRules(configPath));
  } catch (e) {
    console.error(chalk.red(`\n✗  Failed to load rules: ${e.message}\n`));
    process.exit(1);
  }

  const enabledRules = rules.filter(r => r.enabled !== false);
  const disabledCount = rules.length - enabledRules.length;
  console.log(chalk.cyan(`   Rules loaded         : ${enabledRules.length} active, ${disabledCount} disabled`));

  // Scan project
  console.log(chalk.cyan(`\n► Scanning project      : ${projectPath}`));
  const files = scanProject(projectPath, settings);
  console.log(chalk.cyan(`   Files found          : ${files.length} TypeScript/JavaScript files`));
  const testFiles = files.filter(f => f.isTestFile).length;
  console.log(chalk.cyan(`   (of which test files : ${testFiles})`));

  // Analyse
  console.log(chalk.cyan(`\n► Running static analysis...`));
  const findings = analyzeFiles(files, enabledRules, opts.severity);
  console.log(chalk.cyan(`   Analysis complete\n`));

  // Print console summary
  printSummary(findings);

  // Generate reports
  const outputBase = path.resolve(opts.output);
  // Ensure output directory exists
  const outputDir = path.dirname(outputBase);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  if (opts.format === 'excel' || opts.format === 'both') {
    const excelPath = outputBase + '.xlsx';
    generateExcel(findings, files, rules, meta, excelPath);
    console.log(chalk.green(`\n✓  Excel report saved   : ${excelPath}`));
  }

  if (opts.format === 'html' || opts.format === 'both') {
    const htmlPath = outputBase + '.html';
    generateHTML(findings, files, enabledRules, meta, projectPath, htmlPath);
    console.log(chalk.green(`✓  HTML report saved    : ${htmlPath}`));
    console.log(chalk.gray(`   Open in browser → use Ctrl+P / Cmd+P to export as PDF`));
  }

  console.log('');

  // Exit with non-zero if critical findings exist (useful for CI pipelines)
  const criticalCount = findings.filter(f => f.severity === 'CRITICAL').length;
  if (criticalCount > 0) {
    console.log(chalk.red.bold(`⚠  ${criticalCount} CRITICAL finding(s) require immediate attention.\n`));
    process.exit(2);
  }
}

// ─── Output helpers ──────────────────────────────────────────────────────────

function printBanner() {
  console.log('');
  console.log(chalk.red.bold('  ██╗   ██╗███╗   ██╗██╗ ██████╗██████╗ ███████╗██████╗ ██╗████████╗'));
  console.log(chalk.red.bold('  ██║   ██║████╗  ██║██║██╔════╝██╔══██╗██╔════╝██╔══██╗██║╚══██╔══╝'));
  console.log(chalk.red.bold('  ██║   ██║██╔██╗ ██║██║██║     ██████╔╝█████╗  ██║  ██║██║   ██║   '));
  console.log(chalk.red.bold('  ██║   ██║██║╚██╗██║██║██║     ██╔══██╗██╔══╝  ██║  ██║██║   ██║   '));
  console.log(chalk.red.bold('  ╚██████╔╝██║ ╚████║██║╚██████╗██║  ██║███████╗██████╔╝██║   ██║   '));
  console.log(chalk.red.bold('   ╚═════╝ ╚═╝  ╚═══╝╚═╝ ╚═════╝╚═╝  ╚═╝╚══════╝╚═════╝ ╚═╝   ╚═╝   '));
  console.log(chalk.white('                Angular 21 Code Review Tool  v1.0.0'));
  console.log(chalk.gray('                Enterprise · Offline · No AI required\n'));
  console.log(chalk.gray('  ─────────────────────────────────────────────────────────────\n'));
}

function printSummary(findings) {
  const totalBySevirity = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 };
  for (const f of findings) {
    if (totalBySevirity[f.severity] !== undefined) totalBySevirity[f.severity]++;
  }

  console.log(chalk.white.bold('  ┌─────────────────────────────────────────────┐'));
  console.log(chalk.white.bold('  │              FINDINGS SUMMARY               │'));
  console.log(chalk.white.bold('  ├──────────────┬──────────┬───────────────────┤'));
  console.log(chalk.white.bold('  │ Severity     │  Count   │ Action Required   │'));
  console.log(chalk.white.bold('  ├──────────────┼──────────┼───────────────────┤'));

  const actions = {
    CRITICAL: 'Block merge ✗',
    HIGH:     'Fix before release',
    MEDIUM:   'Fix this sprint',
    LOW:      'Fix when possible',
    INFO:     'Team awareness'
  };

  for (const [sev, count] of Object.entries(totalBySevirity)) {
    const col = SEVERITY_COLOR[sev] || chalk.white;
    const sevPad  = sev.padEnd(12);
    const cntPad  = String(count).padStart(6);
    const actPad  = (actions[sev] || '').padEnd(17);
    if (count > 0) {
      console.log(`  │ ${col(sevPad)} │ ${col(cntPad)}   │ ${col(actPad)}  │`);
    } else {
      console.log(`  │ ${chalk.gray(sevPad)} │ ${chalk.gray(cntPad)}   │ ${chalk.gray(actPad)}  │`);
    }
  }

  console.log(chalk.white.bold('  ├──────────────┼──────────┼───────────────────┤'));
  const totalPad = String(findings.length).padStart(6);
  console.log(chalk.white.bold(`  │ TOTAL        │ ${totalPad}   │                   │`));
  console.log(chalk.white.bold('  └──────────────┴──────────┴───────────────────┘\n'));

  // Category breakdown
  const categories = {};
  for (const f of findings) {
    categories[f.category] = (categories[f.category] || 0) + 1;
  }
  if (Object.keys(categories).length > 0) {
    console.log(chalk.white('  By category:'));
    for (const [cat, count] of Object.entries(categories).sort((a, b) => b[1] - a[1])) {
      console.log(chalk.gray(`    ${cat.padEnd(28)} ${count}`));
    }
    console.log('');
  }
}

main().catch(err => {
  console.error(chalk.red('\n✗  Unexpected error:'), err.message);
  if (process.env.DEBUG) console.error(err.stack);
  process.exit(1);
});
