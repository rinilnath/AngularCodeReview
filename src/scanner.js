'use strict';

/**
 * scanner.js — Recursive file discovery engine
 *
 * Walks an Angular project directory, collects all relevant TS/JS files,
 * and returns their contents ready for analysis. Respects exclusion patterns
 * from the rules.yaml settings block.
 */

const fs   = require('fs');
const path = require('path');

// Default exclusions for Angular projects — keeps noise low
const DEFAULT_EXCLUDES = [
  'node_modules',
  'dist',
  '.angular',
  'coverage',
  '.git',
  '.cache',
  'tmp',
  '.nyc_output'
];

const DEFAULT_EXTENSIONS = ['.ts', '.js'];
const DEFAULT_MAX_FILE_KB = 500;

/**
 * Scans a project root and returns an array of file objects.
 *
 * Each file object:
 *   { path, relativePath, name, extension, content, lines, lineCount, isTestFile }
 *
 * @param {string} projectRoot  - Absolute path to the Angular project
 * @param {object} settings     - Settings block from rules.yaml
 * @returns {Array}
 */
function scanProject(projectRoot, settings = {}) {
  const extensions  = settings.include_extensions || DEFAULT_EXTENSIONS;
  const excludes    = settings.exclude_patterns    || DEFAULT_EXCLUDES;
  const maxSizeKb   = settings.max_file_size_kb    || DEFAULT_MAX_FILE_KB;

  const files = [];
  walkDir(projectRoot, projectRoot, extensions, excludes, maxSizeKb, files);
  return files;
}

// ─── Internal helpers ────────────────────────────────────────────────────────

function walkDir(dir, root, extensions, excludes, maxSizeKb, results) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return; // Silently skip unreadable directories (permissions etc.)
  }

  for (const entry of entries) {
    const fullPath    = path.join(dir, entry.name);
    const relativePath = path.relative(root, fullPath).replace(/\\/g, '/');

    if (isExcluded(relativePath, entry.name, excludes)) continue;

    if (entry.isDirectory()) {
      walkDir(fullPath, root, extensions, excludes, maxSizeKb, results);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!extensions.includes(ext)) continue;

      const file = readFile(fullPath, relativePath, entry.name, ext, maxSizeKb);
      if (file) results.push(file);
    }
  }
}

function readFile(fullPath, relativePath, name, extension, maxSizeKb) {
  try {
    const stat = fs.statSync(fullPath);
    if (stat.size > maxSizeKb * 1024) return null; // Skip very large files

    const content = fs.readFileSync(fullPath, 'utf8');
    const lines   = content.split('\n');

    return {
      path:         fullPath,
      relativePath,
      name,
      extension,
      content,
      lines,
      lineCount:    lines.length,
      isTestFile:   detectTestFile(name, relativePath),
      isComponent:  /\.component\.(ts|js)$/.test(name),
      isService:    /\.service\.(ts|js)$/.test(name),
      isModule:     /\.module\.(ts|js)$/.test(name),
      isGuard:      /\.guard\.(ts|js)$/.test(name),
      isInterceptor:/\.interceptor\.(ts|js)$/.test(name),
      isPipe:       /\.pipe\.(ts|js)$/.test(name)
    };
  } catch {
    return null;
  }
}

/**
 * Identifies test/spec files so rules can optionally skip them.
 */
function detectTestFile(name, relativePath) {
  return (
    name.endsWith('.spec.ts')  ||
    name.endsWith('.spec.js')  ||
    name.endsWith('.test.ts')  ||
    name.endsWith('.test.js')  ||
    relativePath.includes('/test/')   ||
    relativePath.includes('/tests/')  ||
    relativePath.includes('/e2e/')    ||
    relativePath.includes('/cypress/')
  );
}

/**
 * Checks whether a path should be excluded.
 * Supports simple string segment matching and basic glob patterns.
 */
function isExcluded(relativePath, name, excludes) {
  for (const pattern of excludes) {
    if (pattern.includes('*')) {
      if (matchGlob(relativePath, pattern)) return true;
    } else {
      // Segment match: exclude if any path component equals pattern
      const segments = relativePath.split('/');
      if (segments.includes(pattern)) return true;
      if (name === pattern)           return true;
      if (relativePath.startsWith(pattern + '/')) return true;
    }
  }
  return false;
}

/**
 * Minimal glob matching for the patterns commonly used in exclude lists:
 *   **\/node_modules\/**  →  matches any path containing node_modules
 *   *.spec.ts             →  matches any spec file
 */
function matchGlob(str, pattern) {
  const s = str.replace(/\\/g, '/');
  const p = pattern
    .replace(/\\/g, '/')
    .replace(/[.+^${}()|[\]\\]/g, '\\$&') // escape regex special chars (except * ?)
    .replace(/\\\*/g, '*')                  // un-escape * we escaped above
    .replace(/\*\*/g, '§DOUBLE§')
    .replace(/\*/g, '[^/]*')
    .replace(/§DOUBLE§/g, '.*')
    .replace(/\?/g, '[^/]');
  try {
    return new RegExp(`^${p}$`, 'i').test(s);
  } catch {
    return false;
  }
}

module.exports = { scanProject };
