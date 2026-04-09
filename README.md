# UniCredit Angular 21 — Static Code Review Tool

> Enterprise-grade, fully **offline** static analysis tool for Angular 21 TypeScript/JavaScript codebases.
> No AI, no API calls, no internet required — safe to run inside corporate firewalls.

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Prerequisites](#prerequisites)
4. [Installation](#installation)
5. [Usage](#usage)
6. [Output Reports](#output-reports)
7. [Rule Categories](#rule-categories)
8. [Full Rule Reference](#full-rule-reference)
9. [Configuration](#configuration)
10. [Suppressing False Positives](#suppressing-false-positives)
11. [Adding Custom Rules](#adding-custom-rules)
12. [Project Structure](#project-structure)
13. [Exit Codes](#exit-codes)
14. [CI/CD Integration](#cicd-integration)
15. [FAQ](#faq)

---

## Overview

This tool was built to introduce a **code review culture** at UniCredit by automating the detection of common issues in Angular 21 projects. It performs static analysis using configurable regex-based rules — no compiler or external service required.

It scans every `.ts` and `.js` file in an Angular project and produces two reports:

| Format | Use Case |
|--------|----------|
| `.xlsx` (Excel) | Sprint review, team leads, audit trail, compliance reporting |
| `.html` (HTML) | Live filtering, on-screen review, print-to-PDF export |

The tool integrates with any CI/CD pipeline and exits with a non-zero code if CRITICAL findings are detected, enabling merge gates.

---

## Features

- **49 built-in rules** across 6 categories (Security, Performance, Error Handling, Maintainability, Angular 21, Banking Compliance)
- **Zero internet access** — fully offline, safe behind corporate firewalls
- **Configurable rules** via YAML — enable/disable any rule without touching code
- **Per-line suppression** — suppress individual false positives with `// review-ignore`
- **Multi-sheet Excel report** — Summary, All Findings, per-category sheets, Rules Reference
- **Interactive HTML report** — filter by severity/category, search, sortable columns, print-to-PDF
- **Angular 21 aware** — flags deprecated `*ngIf/*ngFor/*ngSwitch`, missing signals, non-standalone components
- **Banking compliance tags** — every finding maps to OWASP, PCI-DSS, GDPR, DORA, Banca d'Italia standards
- **CI/CD ready** — exits with code `2` on CRITICAL findings for merge gate enforcement
- **Test file handling** — most rules automatically skip `*.spec.ts` / `*.test.ts` files
- **File-pattern scoping** — rules can be restricted to specific file types (e.g. only `*.component.ts`)

---

## Prerequisites

| Requirement | Version | Notes |
|-------------|---------|-------|
| Node.js | ≥ 18.0.0 | Download from [nodejs.org](https://nodejs.org) |
| npm | ≥ 8.0.0 | Comes bundled with Node.js |

To check your versions:
```bash
node --version
npm --version
```

---

## Installation

### Step 1 — Navigate to the tool folder
```bash
cd unicredit-review-tool
```

### Step 2 — Install dependencies
```bash
npm install
```

This installs 4 packages (all offline after first install):

| Package | Purpose |
|---------|---------|
| `chalk` | Coloured terminal output |
| `commander` | CLI argument parsing |
| `js-yaml` | YAML config file parsing |
| `xlsx` | Excel report generation (SheetJS) |

### Step 3 — Verify the installation
```bash
node review.js --help
```

Expected output:
```
Usage: unicredit-review [options]

UniCredit Angular 21 Enterprise Code Review Tool
...
```

---

## Usage

### Basic — scan a project with default settings
```bash
node review.js --project /path/to/angular-app
```
Generates `unicredit-review-report.xlsx` and `unicredit-review-report.html` in the current directory.

---

### Full syntax
```bash
node review.js [options]

Options:
  -p, --project <path>      Path to the Angular project root  (REQUIRED)
  -c, --config <path>       Path to rules YAML config         (default: ./config/rules.yaml)
  -o, --output <path>       Output base path without extension (default: ./unicredit-review-report)
  -f, --format <format>     excel | html | both               (default: both)
  -s, --severity <level>    Minimum severity to include       (default: INFO)
      --no-color            Disable coloured terminal output
  -h, --help                Show help
  -V, --version             Show version
```

---

### Examples

**Scan a project, output both formats:**
```bash
node review.js --project C:\projects\unicredit-angular-app
```

**Show only HIGH and CRITICAL findings:**
```bash
node review.js --project C:\projects\unicredit-angular-app --severity HIGH
```

**Generate Excel only, save to a reports folder:**
```bash
node review.js --project C:\projects\unicredit-angular-app --format excel --output C:\reports\sprint-42
```

**Use a custom rules config:**
```bash
node review.js --project C:\projects\unicredit-angular-app --config C:\rules\unicredit-custom.yaml
```

**Disable terminal colour (for CI logs):**
```bash
node review.js --project C:\projects\unicredit-angular-app --no-color
```

---

## Output Reports

### Excel Report (`.xlsx`)

The Excel workbook contains the following sheets:

| Sheet | Contents |
|-------|----------|
| **Summary** | Generation date, project info, severity breakdown, category breakdown, top 15 most-affected files, usage guide |
| **All Findings** | Every finding — Rule ID, Category, Severity, File, Line, Code Snippet, Message, Recommendation, Compliance Standards |
| **Security** | Security findings only |
| **Performance** | Performance findings only |
| **Error Handling** | Error handling findings only |
| **Maintainability** | Maintainability findings only |
| **Angular 21** | Angular 21 best-practice findings only |
| **Banking Compliance** | Banking/regulatory findings only |
| **Rules Reference** | All 49 rules with descriptions, recommendations, and compliance mappings |

Category sheets are only created if that category has findings — so a clean codebase produces a leaner workbook.

---

### HTML Report (`.html`)

The HTML report is a **self-contained single file** — no server needed, open directly in any browser.

Features:
- **Summary cards** — Critical / High / Medium / Low / Info counts at a glance
- **Filter by severity** — Show only Critical, or High, etc.
- **Filter by category** — Show only Security, or Banking Compliance, etc.
- **Free-text search** — Search across file names, rule names, and messages
- **Sortable columns** — Click any column header to sort
- **Print to PDF** — Click the `🖨 Export as PDF` button (or Ctrl+P / Cmd+P)
- **Severity colour coding** — Red = Critical, Orange = High, Yellow = Medium, etc.

> **PDF Export:** Open the HTML in Chrome or Edge, click `🖨 Export as PDF`, choose "Save as PDF" in the print dialog. This gives you a professional report suitable for management or audit submission.

---

## Rule Categories

### Security (13 rules)

Covers OWASP Top 10, PCI-DSS, and Angular-specific XSS/injection risks.

| ID | Severity | What it detects |
|----|----------|-----------------|
| SEC-001 | CRITICAL | Hardcoded credentials (API keys, passwords, tokens) |
| SEC-002 | CRITICAL | `eval()` usage |
| SEC-003 | HIGH | Direct `.innerHTML` assignment (XSS risk) |
| SEC-004 | HIGH | `document.write()` usage |
| SEC-005 | HIGH | Sensitive data in `localStorage`/`sessionStorage` |
| SEC-006 | HIGH | Hardcoded HTTP (non-HTTPS) URLs |
| SEC-007 | HIGH | Sensitive data in `console.log/debug/info` |
| SEC-008 | HIGH | `DomSanitizer.bypassSecurityTrust*()` usage |
| SEC-009 | HIGH | Private key / PEM certificate in source |
| SEC-010 | MEDIUM | `debugger` statement |
| SEC-011 | MEDIUM | `Math.random()` for security-sensitive values |
| SEC-012 | MEDIUM | Weak hashing algorithms (MD5, SHA-1, RC4, DES) |
| SEC-013 | LOW | `alert()` / `confirm()` / `prompt()` in production code |

---

### Performance (7 rules)

Covers Angular rendering, RxJS patterns, and bundle size.

| ID | Severity | What it detects |
|----|----------|-----------------|
| PERF-001 | HIGH | `*ngFor` without `trackBy` (also deprecated syntax) |
| PERF-002 | HIGH | `.subscribe()` in components without `takeUntilDestroyed()` |
| PERF-003 | HIGH | Nested `.subscribe()` calls (RxJS anti-pattern) |
| PERF-004 | MEDIUM | `@Component` without `ChangeDetectionStrategy.OnPush` |
| PERF-005 | MEDIUM | `console.log/debug/info` in production code |
| PERF-006 | MEDIUM | `setInterval/setTimeout` without cleanup in components |
| PERF-007 | LOW | Barrel index imports (`from '../../index'`) |

---

### Error Handling (6 rules)

Covers silent failures, unhandled rejections, and poor error messages.

| ID | Severity | What it detects |
|----|----------|-----------------|
| ERR-001 | HIGH | Empty `catch` block `catch(e) {}` |
| ERR-002 | HIGH | `catch` block with only a comment (swallowed error) |
| ERR-003 | HIGH | `HttpClient` call without `catchError()` operator |
| ERR-004 | MEDIUM | Promise `.then()` without `.catch()` |
| ERR-005 | MEDIUM | `throw new Error()` without a message |
| ERR-006 | LOW | Plain `Error` class (recommend typed custom errors) |

---

### Maintainability (7 rules)

Covers TypeScript safety, technical debt, and code clarity.

| ID | Severity | What it detects |
|----|----------|-----------------|
| MAINT-001 | HIGH | TypeScript `: any` type |
| MAINT-002 | HIGH | `as any` type assertion |
| MAINT-003 | MEDIUM | `TODO` / `FIXME` / `HACK` / `XXX` comments |
| MAINT-004 | MEDIUM | Non-null assertion operator `!.` chaining |
| MAINT-005 | LOW | Magic numbers in business logic |
| MAINT-006 | LOW | Commented-out code blocks |
| MAINT-007 | LOW | `console.warn/error` in production code |

---

### Angular 21 (8 rules)

Enforces Angular 17–21 best practices and migration from deprecated APIs.

| ID | Severity | What it detects |
|----|----------|-----------------|
| ANG-001 | HIGH | Deprecated `*ngIf` → migrate to `@if` |
| ANG-002 | HIGH | Deprecated `*ngSwitch` → migrate to `@switch` |
| ANG-003 | HIGH | `@NgModule` usage → migrate to standalone components |
| ANG-004 | MEDIUM | `ViewEncapsulation.None` (styles leak globally) |
| ANG-005 | MEDIUM | Direct DOM manipulation via `nativeElement` |
| ANG-006 | MEDIUM | `HttpClient` injected directly into a component |
| ANG-007 | MEDIUM | `BehaviorSubject` in component → prefer Signal |
| ANG-008 | LOW | `ngOnInit` subscription without visible cleanup |

---

### Banking Compliance (8 rules)

Maps directly to PCI-DSS, GDPR, DORA, and Banca d'Italia Circular 285.

| ID | Severity | What it detects |
|----|----------|-----------------|
| BANK-001 | CRITICAL | IBAN-format string literal in source code |
| BANK-002 | CRITICAL | Payment card number (PAN) in source code |
| BANK-003 | HIGH | Italian Fiscal Code (Codice Fiscale) in source |
| BANK-004 | HIGH | IDOR risk — dynamic ID in financial API path |
| BANK-005 | HIGH | Floating-point arithmetic on financial amounts |
| BANK-006 | MEDIUM | Insecure proxy config (`secure:false`, `changeOrigin:false`) |
| BANK-007 | MEDIUM | Financial state-change without audit trail call |
| BANK-008 | MEDIUM | Hardcoded timeout/retry values on financial API calls |

---

## Full Rule Reference

Every rule in `config/rules.yaml` has the following fields:

```yaml
- id: SEC-001                        # Unique rule identifier
  enabled: true                      # Set to false to disable without deleting
  category: Security                 # Display category
  severity: CRITICAL                 # CRITICAL | HIGH | MEDIUM | LOW | INFO
  name: Hardcoded Credentials        # Short display name
  description: >                     # Full explanation of the risk
    ...
  pattern: "(api[_-]?key)..."        # ECMAScript regex (applied to each line or full file)
  flags: "i"                         # Regex flags: i=case-insensitive, s=dotAll, m=multiline
  mode: line                         # "line" (per-line) | "multiline" (whole file)
  skip_in_tests: false               # true = skip *.spec.ts files (default: true)
  match_in_comments: false           # true = also match comment-only lines
  file_pattern: "**/*.component.ts"  # Optional: restrict rule to matching files only
  message: "..."                     # Short finding message shown in reports
  recommendation: >                  # Actionable fix guidance shown in reports
    ...
  compliance:                        # Compliance standards this rule addresses
    - OWASP-A07:2021
    - PCI-DSS-3.4
```

---

## Configuration

The rules file is at `config/rules.yaml`. It has two top-level sections:

### `settings` block

```yaml
settings:
  include_extensions:
    - ".ts"
    - ".js"
  exclude_patterns:
    - "node_modules"
    - "dist"
    - ".angular"
    - "coverage"
    - "**/*.d.ts"      # TypeScript declaration files (add your own exclusions here)
  max_file_size_kb: 500  # Skip files larger than this (prevents scanning generated files)
```

**To exclude a folder from scanning**, add it to `exclude_patterns`:
```yaml
exclude_patterns:
  - "node_modules"
  - "dist"
  - "legacy-module"      # Add this to skip a legacy folder
  - "src/generated"      # Or a generated code folder
```

---

### Disabling a rule

```yaml
- id: MAINT-005
  enabled: false          # <-- just add this line
  category: Maintainability
  severity: LOW
  name: Magic Number in Business Logic
  ...
```

---

### Changing a severity

If your team decides `PERF-004` (missing OnPush) should be HIGH instead of MEDIUM:
```yaml
- id: PERF-004
  severity: HIGH           # <-- change this
  ...
```

---

## Suppressing False Positives

To suppress a specific finding on a single line, add a suppression comment at the end:

```typescript
// Accepted patterns:
const value = someCall();  // review-ignore
const value = someCall();  // nolint
const value = someCall();  // nosec
const value = someCall();  // review-skip
```

**Example — suppress a false positive IBAN detection in a test helper:**
```typescript
const TEST_IBAN = 'IT60X0542811101000000123456'; // review-ignore
```

**Example — suppress an intentional `any` type for a third-party integration:**
```typescript
private legacyAdapter: any; // review-ignore — third-party SDK has no types
```

> Use suppressions sparingly. Each suppression should have a comment explaining why. Suppressions are visible in code review and should be justified.

---

## Adding Custom Rules

To add a new rule specific to UniCredit's codebase, open `config/rules.yaml` and add an entry following the standard structure.

**Example — detect direct use of a deprecated internal API:**
```yaml
- id: UC-001
  enabled: true
  category: Maintainability
  severity: HIGH
  name: Deprecated LegacyPaymentService Usage
  description: >
    LegacyPaymentService was deprecated in Q1 2025 and will be removed
    in the Q3 2025 release. All new code must use PaymentGatewayService.
  pattern: "LegacyPaymentService"
  flags: ""
  mode: line
  skip_in_tests: false
  message: "LegacyPaymentService is deprecated — use PaymentGatewayService."
  recommendation: >
    Replace LegacyPaymentService with PaymentGatewayService.
    See migration guide: https://confluence.unicredit.eu/payment-migration
  compliance:
    - UC-INTERNAL-STD-2025
```

**Example — flag hardcoded UniCredit environment URLs:**
```yaml
- id: UC-002
  enabled: true
  category: Security
  severity: HIGH
  name: Hardcoded UniCredit Internal URL
  description: >
    UniCredit internal API URLs must be read from environment config,
    not hardcoded. Hardcoded URLs break environment promotion and
    expose internal network topology.
  pattern: "(api|svc|ws)\\.unicredit\\.(eu|it)"
  flags: "i"
  mode: line
  skip_in_tests: false
  message: "Hardcoded UniCredit internal URL — move to environment configuration."
  recommendation: >
    Use Angular environment files:
      environment.ts: { paymentApiUrl: 'https://api.unicredit.eu/payments' }
    Then: this.http.get(environment.paymentApiUrl + '/submit')
  compliance:
    - OWASP-A05:2021
```

---

## Project Structure

```
unicredit-review-tool/
│
├── review.js                    # CLI entry point — run this
│
├── config/
│   └── rules.yaml               # All 49 rules — edit this to customise
│
├── src/
│   ├── scanner.js               # Recursive file discovery engine
│   ├── rule-engine.js           # Rule loader and pattern matching engine
│   └── reporters/
│       ├── excel.js             # Excel (.xlsx) report generator
│       └── html.js              # HTML report generator (filterable + print-to-PDF)
│
├── package.json
├── package-lock.json
└── README.md                    # This file
```

**Dependency overview:**

| File | Responsibilities |
|------|-----------------|
| `review.js` | CLI args, validation, orchestration, console summary |
| `scanner.js` | Walk directory tree, read files, classify file types (component/service/test/etc.) |
| `rule-engine.js` | Load YAML rules, apply per-line or multiline regex, build findings list |
| `excel.js` | Build multi-sheet workbook using SheetJS, write `.xlsx` |
| `html.js` | Generate self-contained HTML with embedded JS for filtering and PDF export |
| `rules.yaml` | Source of truth for all rules — no code change needed to add/modify rules |

---

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Analysis completed, no CRITICAL findings |
| `1` | Fatal error (missing project path, unreadable config, etc.) |
| `2` | Analysis completed, **one or more CRITICAL findings detected** |

Exit code `2` is intentional — it allows CI/CD pipelines to block merges when critical security or compliance issues are found.

---

## CI/CD Integration

### Azure DevOps Pipeline

```yaml
# azure-pipelines.yml
- task: NodeTool@0
  inputs:
    versionSpec: '18.x'

- script: |
    cd unicredit-review-tool
    npm install
    node review.js \
      --project $(Build.SourcesDirectory) \
      --output $(Build.ArtifactStagingDirectory)/code-review \
      --format both \
      --severity HIGH \
      --no-color
  displayName: 'Run UniCredit Code Review'
  continueOnError: false  # Fail the build on exit code 2

- task: PublishBuildArtifacts@1
  inputs:
    PathtoPublish: '$(Build.ArtifactStagingDirectory)'
    ArtifactName: 'code-review-report'
  displayName: 'Publish Review Reports'
```

### GitHub Actions

```yaml
# .github/workflows/code-review.yml
name: Code Review

on: [pull_request]

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '18'

      - name: Install review tool
        run: cd unicredit-review-tool && npm install

      - name: Run code review
        run: |
          node unicredit-review-tool/review.js \
            --project . \
            --output ./reports/review \
            --format both \
            --severity HIGH \
            --no-color

      - name: Upload reports
        uses: actions/upload-artifact@v4
        with:
          name: code-review-reports
          path: reports/
```

### Jenkins (Groovy Pipeline)

```groovy
stage('Code Review') {
    steps {
        sh '''
            cd unicredit-review-tool
            npm install
            node review.js \
              --project ${WORKSPACE} \
              --output ${WORKSPACE}/reports/code-review \
              --format both \
              --severity HIGH \
              --no-color
        '''
    }
    post {
        always {
            archiveArtifacts artifacts: 'reports/**', fingerprint: true
        }
    }
}
```

> **Tip:** Use `--severity HIGH` in CI pipelines so LOW/MEDIUM findings don't block builds. Reserve CRITICAL+HIGH for merge gates, and schedule a weekly LOW+MEDIUM sweep separately.

---

## FAQ

**Q: Does this tool send any data to the internet?**
> No. The tool is 100% offline. It uses only Node.js built-in modules and 4 local npm packages. No API calls are made. Safe to run in air-gapped or corporate firewall environments.

**Q: Why are there findings in my `*.spec.ts` test files?**
> By default, most rules skip test files (`skip_in_tests: true`). Rules that also apply to tests (e.g. no hardcoded IBANs) have `skip_in_tests: false`. To change this for a specific rule, edit `config/rules.yaml`.

**Q: The tool flagged something that is intentionally there — how do I suppress it?**
> Add `// review-ignore` at the end of the line. Document why in a comment. See [Suppressing False Positives](#suppressing-false-positives).

**Q: Can I run this on a monorepo with multiple Angular apps?**
> Yes. Point `--project` at the monorepo root. Use `exclude_patterns` in `rules.yaml` to exclude unrelated packages. You can also run the tool multiple times with different `--project` and `--output` paths for per-app reports.

**Q: How do I add a rule that checks for something in HTML template files?**
> The tool currently scans `.ts` and `.js` files only. To scan `.html` templates, add `.html` to `include_extensions` in the `settings` block of `rules.yaml`. Be aware that HTML-specific regex patterns will be needed and `.html` files may produce more noise.

**Q: Can I run this as part of a pre-commit hook?**
> Yes. Install [Husky](https://typicode.com/husky) and add:
> ```json
> "pre-commit": "node unicredit-review-tool/review.js --project . --severity CRITICAL --format html --no-color"
> ```
> Running only `--severity CRITICAL` on commit keeps it fast.

**Q: A rule is producing too many false positives. What should I do?**
> 1. Check if the rule's regex can be tightened — open a PR against `rules.yaml`
> 2. Lower the severity so it doesn't block CI
> 3. Set `enabled: false` temporarily while you refine it
> 4. Use `// review-ignore` for specific known-safe occurrences

**Q: The tool found 0 findings but I know there are issues. Why?**
> Check that `--project` points to the Angular source root (where `src/` is), not a subdirectory. Also check `exclude_patterns` in `rules.yaml` — you may have accidentally excluded your source folders.

---

## Compliance Mapping

| Standard | Coverage |
|----------|----------|
| OWASP Top 10 (2021) | A01 Broken Access Control, A02 Crypto Failures, A03 Injection, A04 Insecure Design, A05 Misconfig, A07 Auth Failures, A09 Logging |
| PCI-DSS v4.0 | 1.3 (Network controls), 3.3/3.4/3.5 (Sensitive data), 4.2 (Encryption in transit), 6.2/6.3 (Secure development), 7.2 (Access control), 8.2 (Auth), 10.2/10.3 (Audit logs) |
| GDPR | Art. 5 (Data minimisation), Art. 25 (Privacy by design) |
| DORA (EU 2022/2554) | Art. 9 (ICT risk management — resilience, logging, financial ops) |
| Banca d'Italia Circ. 285 | IT risk and operational continuity requirements |
| CWE | CWE-79, 95, 209, 312, 319, 321, 327, 338, 390, 401, 476, 532, 639, 682, 755, 798 |

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | April 2026 | Initial release — 49 rules, Excel + HTML reports |

---

*Built for UniCredit · Angular 21 · Enterprise use · Fully offline*
