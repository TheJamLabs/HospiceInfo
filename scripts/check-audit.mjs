// CI audit gate (issue #10, criterion 4): consumes `npm audit --json`
// (path given as argv[2], default .tmp-audit.json — written by
// .github/workflows/ci.yml) and fails on any high-or-critical advisory
// EXCEPT the risk-accepted xlsx pair recorded in ADR-0048
// (docs/adr/0048-xlsx-scoped-risk-accept.md, owner decision 2026-12-05,
// issue #14). Any new advisory, any new xlsx advisory, or an ADR-0048
// revisit trigger firing (npm fix published / reader change / pin update)
// fails this gate — the carry is scoped, not open-ended.

import { readFileSync } from 'node:fs';

const RISK_ACCEPTED = new Set([
  'GHSA-4r6h-8v6p-xvw6', // xlsx prototype pollution (CWE-1321)
  'GHSA-5pgg-2g8v-p4x9', // xlsx ReDoS (CWE-1333)
]);
const RISK_ACCEPTED_PACKAGE = 'xlsx';
const AUDIT_LEVELS = new Set(['high', 'critical']);

const auditPath = process.argv[2] ?? '.tmp-audit.json';
const audit = JSON.parse(readFileSync(auditPath, 'utf8'));
const vulnerabilities = audit.vulnerabilities ?? {};

const blocking = [];
const accepted = [];
for (const [name, vuln] of Object.entries(vulnerabilities)) {
  const advisories = vuln.via.filter((v) => typeof v === 'object');
  const relevant = advisories.filter((v) => AUDIT_LEVELS.has(v.severity));
  if (relevant.length === 0) continue;
  if (name === RISK_ACCEPTED_PACKAGE && relevant.every((v) => RISK_ACCEPTED.has(v.url?.split('/').pop()))) {
    accepted.push(name);
    continue;
  }
  blocking.push(
    `${name} (${vuln.severity}): ` +
      relevant.map((v) => `${v.title} [${v.url}]`).join('; '),
  );
}

if (blocking.length > 0) {
  console.error('check-audit: BLOCKING advisories found:');
  for (const line of blocking) console.error(`  - ${line}`);
  console.error(
    'check-audit: only the ADR-0048 risk-accepted xlsx advisories are tolerated;\n' +
      'remediate the above (upgrade, replace, or record a new owner risk-accept).',
  );
  process.exit(1);
}

if (accepted.length > 0) {
  console.log(
    `check-audit: OK — ${accepted.length} risk-accepted package(s) carried per ADR-0048 ` +
      `(${[...accepted].join(', ')}); no other high-or-critical advisories.`,
  );
} else {
  console.log('check-audit: OK — no high-or-critical advisories.');
}