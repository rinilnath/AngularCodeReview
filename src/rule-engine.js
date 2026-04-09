'use strict';

/**
 * rule-engine.js — Static analysis engine
 *
 * Loads rules from a YAML config file and applies each rule to each
 * scanned file using regex pattern matching. No AI, no network calls.
 *
 * Rule modes:
 *   'line'      - Pattern applied per-line (gives exact line numbers)
 *   'multiline' - Pattern applied to full file content (for block-level patterns)
 *
 * Suppression:
 *   A line ending with // review-ignore or // nolint will be skipped.
 */

const fs   = require('fs');
const yaml = require('js-yaml');

const SEVERITY_ORDER = { CRITICAL: 5, HIGH: 4, MEDIUM: 3, LOW: 2, INFO: 1 };

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Loads and normalises rules from a YAML file.
 * @returns {{ rules: Array, settings: object, meta: object }}
 */
function loadRules(configPath) {
  const raw    = fs.readFileSync(configPath, 'utf8');
  const config = yaml.load(raw);

  if (!Array.isArray(config.rules)) {
    throw new Error('rules.yaml must contain a top-level "rules" array.');
  }

  const rules = config.rules.map(normaliseRule);
  return {
    rules,
    settings: config.settings || {},
    meta:     config.meta     || {}
  };
}

/**
 * Runs all enabled rules against all files.
 * @param {Array}  files       - From scanner.scanProject()
 * @param {Array}  rules       - Normalised rules (already filtered to enabled)
 * @param {string} minSeverity - Minimum severity to include in output
 * @returns {Array} findings, sorted by severity desc then file path
 */
function analyzeFiles(files, rules, minSeverity = 'INFO') {
  const minLevel = SEVERITY_ORDER[minSeverity.toUpperCase()] || 1;
  const findings = [];

  for (const file of files) {
    for (const rule of rules) {
      // Skip if below minimum severity threshold
      if ((SEVERITY_ORDER[rule.severity] || 0) < minLevel) continue;

      // Skip test files if the rule says so
      if (rule.skip_in_tests && file.isTestFile) continue;

      // Apply file_pattern restriction if specified
      if (rule.file_pattern && !matchesFilePattern(file.relativePath, rule.file_pattern)) continue;

      const hits = applyRule(rule, file);
      findings.push(...hits);
    }
  }

  // Sort: highest severity first, then by file path, then by line number
  findings.sort((a, b) => {
    const sevDiff = (SEVERITY_ORDER[b.severity] || 0) - (SEVERITY_ORDER[a.severity] || 0);
    if (sevDiff !== 0) return sevDiff;
    const pathDiff = a.relativePath.localeCompare(b.relativePath);
    if (pathDiff !== 0) return pathDiff;
    return a.lineNumber - b.lineNumber;
  });

  return findings;
}

// ─── Rule application ────────────────────────────────────────────────────────

function applyRule(rule, file) {
  if (!rule.pattern) return [];

  const findings = [];

  try {
    if (rule.mode === 'multiline') {
      findings.push(...applyMultiline(rule, file));
    } else {
      findings.push(...applyPerLine(rule, file));
    }
  } catch (e) {
    // Silently skip rules with invalid regex to not interrupt the full scan
  }

  return findings;
}

function applyPerLine(rule, file) {
  const findings = [];
  // Strip 'g' and 'm' flags for per-line matching; we test each line individually
  const flags = (rule.flags || '').replace(/[gm]/g, '');
  let regex;
  try {
    regex = new RegExp(rule.pattern, flags);
  } catch {
    return [];
  }

  for (let i = 0; i < file.lines.length; i++) {
    const line = file.lines[i];
    if (isSuppressed(line)) continue;
    if (isCommentLine(line) && !rule.match_in_comments) continue;

    if (regex.test(line)) {
      findings.push(buildFinding(rule, file, i + 1, line.trim()));
    }
  }
  return findings;
}

function applyMultiline(rule, file) {
  const findings = [];
  const flags = ((rule.flags || '') + 'g').replace(/([gmsiy])\1+/g, '$1'); // dedupe flags
  let regex;
  try {
    regex = new RegExp(rule.pattern, flags);
  } catch {
    return [];
  }

  let match;
  const seen = new Set(); // Prevent duplicate findings on overlapping matches

  while ((match = regex.exec(file.content)) !== null) {
    const lineNum  = getLineNumber(file.content, match.index);
    const lineText = (file.lines[lineNum - 1] || '').trim();
    const key      = `${lineNum}:${rule.id}`;

    if (!seen.has(key) && !isSuppressed(lineText)) {
      seen.add(key);
      findings.push(buildFinding(rule, file, lineNum, lineText));
    }

    // Guard against infinite loop on zero-length matches
    if (match[0].length === 0) regex.lastIndex++;
  }
  return findings;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildFinding(rule, file, lineNumber, lineContent) {
  return {
    ruleId:          rule.id,
    ruleName:        rule.name,
    category:        rule.category,
    severity:        rule.severity,
    description:     rule.description,
    message:         rule.message,
    recommendation:  rule.recommendation || '',
    compliance:      rule.compliance      || [],
    filePath:        file.path,
    relativePath:    file.relativePath,
    fileName:        file.name,
    lineNumber,
    lineContent:     (lineContent || '').substring(0, 200), // cap long lines
    isTestFile:      file.isTestFile
  };
}

function normaliseRule(raw) {
  return {
    id:                raw.id            || 'UNKNOWN',
    enabled:           raw.enabled       !== false,
    category:          raw.category      || 'General',
    severity:         (raw.severity      || 'MEDIUM').toUpperCase(),
    name:              raw.name          || '',
    description:       raw.description   || '',
    message:           raw.message       || raw.description || '',
    recommendation:    raw.recommendation|| '',
    pattern:           raw.pattern       || '',
    flags:             raw.flags         || 'i',
    mode:              raw.mode          || 'line',
    skip_in_tests:     raw.skip_in_tests !== false,
    match_in_comments: raw.match_in_comments === true,
    file_pattern:      raw.file_pattern  || null,
    compliance:        raw.compliance    || []
  };
}

/**
 * Returns the 1-based line number for a character index in a string.
 */
function getLineNumber(content, index) {
  return content.substring(0, index).split('\n').length;
}

/**
 * True if the line ends with a suppression comment.
 * Supported: // review-ignore  // nolint  // nosec  // review-skip
 */
function isSuppressed(line) {
  return /\/\/\s*(review-ignore|nolint|nosec|review-skip)\b/i.test(line);
}

/**
 * True if the line is purely a comment (starts with // after optional whitespace).
 * Used to avoid flooding results with commented-out code being caught by rules
 * designed for live code — unless the rule explicitly opts in.
 */
function isCommentLine(line) {
  return /^\s*\/\//.test(line) || /^\s*\*/.test(line);
}

/**
 * Checks if a file path matches a simple glob or substring pattern.
 */
function matchesFilePattern(relativePath, pattern) {
  if (pattern.includes('*')) {
    const regex = new RegExp(
      '^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&')
                   .replace(/\\\*/g, '*')
                   .replace(/\*\*/g, '§')
                   .replace(/\*/g, '[^/]*')
                   .replace(/§/g, '.*') + '$',
      'i'
    );
    return regex.test(relativePath.replace(/\\/g, '/'));
  }
  return relativePath.replace(/\\/g, '/').includes(pattern);
}

module.exports = { loadRules, analyzeFiles };
