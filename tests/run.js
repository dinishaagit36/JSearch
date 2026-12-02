// Usage: node tests/run.js unit|api [unit|api]
// Runs every *.test.js in tests/<kind>. Files run one at a time because API suites share one test database.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const kinds = process.argv.slice(2);
if (!kinds.length || kinds.some((k) => !['unit', 'api'].includes(k))) {
  console.error('Usage: node tests/run.js unit|api [unit|api]');
  process.exit(2);
}

let failed = false;
for (const kind of kinds) {
  const dir = path.join(__dirname, kind);
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith('.test.js')).sort().map((f) => path.join(dir, f))
    : [];
  if (!files.length) {
    console.error(`No test files found in ${dir}`);
    failed = true;
    continue;
  }
  const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files], { stdio: 'inherit' });
  if (r.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
