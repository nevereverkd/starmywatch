import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import ts from 'typescript';
import { scanPerformance } from '../dist/agents/performance/scanner.js';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const fixture = join(root, 'fixtures', 'inventory-app');
const runs = join(root, 'runs');
await mkdir(runs, { recursive: true });
const output = await mkdtemp(join(runs, 'inventory-live-'));
const baseline = join(output, 'baseline');
const candidate = join(output, 'candidate');
await cp(fixture, baseline, { recursive: true });
const target = 'src/pricing.ts';
const candidatePath = process.argv[2] ?? join(fixture, target);
const baselineCommit = 'e7f72c2ca70c2a7a40132c333c6419c1b3d93850';

const baselinePricing = await readFile(join(root, 'frontend/src/inventory-baseline.ts'), 'utf8');
await writeFile(join(baseline, target), baselinePricing);
console.log('Setup: loaded the bundled baseline pricing file before the Tirion optimization.');

const findings = await scanPerformance(baseline);
const finding = findings.find(item => item.file === target && item.rule === 'nested-loop');
assert.ok(finding, 'Night Shift must discover the inventory nested loop');
console.log(`Finding: ${finding.title} at ${finding.file}:${finding.line}`);

await cp(baseline, candidate, { recursive: true });
const optimized = await readFile(candidatePath, 'utf8');
const marker = 'export function matchingItems(';
assert.ok(baselinePricing.includes(marker) && optimized.includes(marker));
assert.equal(optimized.split(marker)[0], baselinePricing.split(marker)[0]);
await writeFile(join(candidate, target), optimized);
const candidateSource = process.argv[2] ? 'supplied candidate file' : 'committed Tirion patch';
console.log(`Candidate: ${candidateSource}.`);

for (const cwd of [baseline, candidate]) {
  await run(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit'], { cwd, timeout: 30000 });
  await run(process.execPath, ['--test', 'tests/pricing.test.mjs'], { cwd, timeout: 30000 });
}

async function loadMatching(app) {
  const compiled = ts.transpileModule(await readFile(join(app, target), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  const moduleFile = join(app, 'pricing-benchmark.mjs');
  await writeFile(moduleFile, compiled.outputText);
  return (await import(pathToFileURL(moduleFile).href)).matchingItems;
}

const before = await loadMatching(baseline);
const after = await loadMatching(candidate);
const a = { sku: 'A', price: 10, quantity: 1 };
const b = { sku: 'B', price: 20, quantity: 2 };
const otherA = { sku: 'A', price: 30, quantity: 1 };
for (const match of [before, after]) {
  assert.deepEqual(match([a, b, otherA], ['B', 'A', 'A', 'missing']), [a, a, b, otherA, otherA]);
  assert.deepEqual(match([a, b], []), []);
  assert.deepEqual(match([], ['A']), []);
}
console.log('Checks passed: typecheck, subtotal test, and matching order, duplicates and empty inputs.');

const items = Array.from({ length: 6000 }, (_, index) => ({ sku: `SKU-${index}`, price: 10, quantity: 1 }));
const skus = items.filter((_, index) => index % 2 === 0).map(item => item.sku);
const expected = before(items, skus);
assert.deepEqual(after(items, skus), expected);
const beforeTimes = [];
const afterTimes = [];
function measure(match, times) {
  const start = performance.now();
  const result = match(items, skus);
  times.push(performance.now() - start);
  assert.equal(result.length, expected.length);
}
for (let sample = 0; sample < 7; sample++) {
  if (sample % 2 === 0) {
    measure(before, beforeTimes);
    measure(after, afterTimes);
  } else {
    measure(after, afterTimes);
    measure(before, beforeTimes);
  }
}
const median = times => [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)];
const baselineMs = median(beforeTimes);
const candidateMs = median(afterTimes);
const improvementPercent = (1 - candidateMs / baselineMs) * 100;
const passed = improvementPercent >= 10;
const receipt = {
  target: 'inventory-app', baselineCommit, finding, candidateSource,
  checks: { typecheck: 'passed', pricingTest: 'passed', matchingBehavior: 'passed' },
  benchmark: { items: items.length, skus: skus.length, baselineMs, candidateMs, beforeTimes, afterTimes,
    improvementPercent, minimumImprovementPercent: 10, passed },
  qualityGate: passed ? 'passed' : 'failed',
};
await writeFile(join(output, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
console.log(`Median: ${baselineMs.toFixed(2)} ms → ${candidateMs.toFixed(2)} ms (${improvementPercent.toFixed(1)}% lower runtime).`);
console.log(`Local verification: ${passed ? 'PASS' : 'FAIL'} · Receipt: ${join(output, 'receipt.json')}`);
if (!passed) process.exitCode = 1;
