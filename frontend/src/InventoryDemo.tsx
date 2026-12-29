import { applyInventoryPlan, isInventoryPlan, type InventoryPlan } from './inventory-plan';
import receipt from './inventory-deepseek-receipt.json';
import { useState } from 'react';
import { matchingItems, subtotal, type Item } from './inventory-deepseek';

type Result = {
  rejected: boolean;
  benchmark?: { before: number; after: number; improvement: number };
};

async function runInventoryDemo(breakDuplicates: boolean, plan?: InventoryPlan): Promise<Result> {
  const { matchingItems: baseline } = await import('./inventory-baseline');
  const candidate = plan ? applyInventoryPlan(plan) : breakDuplicates
    ? (items: Item[], skus: string[]) => matchingItems(items, [...new Set(skus)])
    : matchingItems;
  const a = { sku: 'A', price: 12, quantity: 3 };
  const b = { sku: 'B', price: 8, quantity: 1 };
  const matches = candidate([a, b], ['B', 'A', 'A', 'missing']);
  if (matches.length !== 3 || matches[0] !== a || matches[1] !== a || matches[2] !== b ||
      subtotal([a, b]) !== 44 || candidate([a], []).length || candidate([], ['A']).length) {
    return { rejected: true };
  }

  const items = Array.from({ length: 6000 }, (_, i) => ({ sku: `SKU-${i}`, price: 10, quantity: 1 }));
  const skus = items.filter((_, i) => i % 2 === 0).map(item => item.sku);
  const expected = baseline(items, skus);
  function measure(match: typeof baseline) {
    const start = performance.now();
    const output = match(items, skus);
    const elapsed = performance.now() - start;
    if (output.length !== expected.length || output.some((item, i) => item !== expected[i])) {
      throw new Error('Benchmark outputs differ.');
    }
    return elapsed;
  }

  const beforeTimes: number[] = [];
  const afterTimes: number[] = [];
  for (let i = 0; i < 7; i++) {
    if (i % 2 === 0) {
      beforeTimes.push(measure(baseline));
      afterTimes.push(measure(candidate));
    } else {
      afterTimes.push(measure(candidate));
      beforeTimes.push(measure(baseline));
    }
  }
  const before = beforeTimes.sort((a, b) => a - b)[3];
  const after = afterTimes.sort((a, b) => a - b)[3];
  const improvement = before > 0 ? (1 - after / before) * 100 : 0;
  return { rejected: improvement < 10, benchmark: { before, after, improvement } };
}

export function InventoryDemo({ generationUrl }: { generationUrl: string }) {
  const [presenterCode, setPresenterCode] = useState('');
  const [generated, setGenerated] = useState<InventoryPlan>();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState('');

  async function run(mode: 'live' | 'backup' | 'broken') {
    setRunning(true);
    setResult(undefined);
    setError('');
    setGenerated(undefined);
    try {
      if (mode === 'live') {
        const response = await fetch(generationUrl, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + presenterCode },
          signal: AbortSignal.timeout(30000),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message ?? 'Live generation failed.');
        if (!isInventoryPlan(data.plan)) throw new Error('Unsupported patch.');
        setGenerated(data.plan);
        setResult(await runInventoryDemo(false, data.plan));
      } else {
        setResult(await runInventoryDemo(mode === 'broken'));
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The inventory run failed.');
    } finally {
      setRunning(false);
    }
  }

  const recorded = receipt.benchmark;
  return <section className="bento-card" aria-labelledby="inventory-demo-heading">
    <h2 id="inventory-demo-heading">Run inventory verification</h2>
    <p>The original lookup scanned every requested SKU for each item. DeepSeek-V4.1-Flash-1017 generated a patch through Tirion that counts requests in a map.</p>
    <p><strong>Recorded local run</strong> · {recorded.baselineMs.toFixed(2)} ms → {recorded.candidateMs.toFixed(2)} ms · {recorded.improvementPercent.toFixed(1)}% lower median runtime.</p>
    <p>TypeScript, pricing tests, and matching behavior passed. Seven samples per version on {recorded.items.toLocaleString('en-US')} synthetic items and {recorded.skus.toLocaleString('en-US')} SKU requests.</p>
    <details>
      <summary>View verified DeepSeek receipt</summary>
      <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(receipt, null, 2)}</pre>
    </details>
    <p>Live generation must preserve duplicate SKU matches and inventory order.</p>
    <label>Presenter code <input type="password" autoComplete="off" value={presenterCode} onChange={event => setPresenterCode(event.target.value)}/></label>{' '}
    <button className="secondary" disabled={running || !presenterCode} onClick={() => void run('live')}>Generate fix live</button>{' '}
    <button className="secondary" disabled={running} onClick={() => void run('backup')}>Run verified DeepSeek patch</button>{' '}
    <button className="secondary" disabled={running} onClick={() => void run('broken')}>Try a broken patch</button>
    <div role="status">
      {running && <p>Working on the inventory run…</p>}
      {generated && <><p>Live DeepSeek patch</p><pre>{JSON.stringify(generated, null, 2)}</pre></>}
      {error && <p>Gate blocked. {error}</p>}
      {result && <>
        <p><strong>{result.rejected ? 'Gate blocked' : 'Gate passed'}</strong></p>
        {result.benchmark ? <>
          <p>Behavior passed. Order, duplicates, item identity, subtotal and empty inputs were checked.</p>
          <p>{result.benchmark.before.toFixed(2)} ms → {result.benchmark.after.toFixed(2)} ms · {result.benchmark.improvement.toFixed(1)}% improvement · 10% required.</p>
          <p>Median of seven fresh samples per version on 6,000 synthetic items and 3,000 SKU requests.</p>
        </> : <p>{generated ? 'The patch changed inventory results. The gate stopped before benchmarking.' : 'Duplicate SKU matches were lost. The gate stopped before benchmarking.'}</p>}
        {result.rejected ? <p>Publication blocked.</p> : <a href="https://github.com/nevereverkd/vibe_to_production/pull/4" target="_blank" rel="noopener">Review the earlier inventory PR</a>}
      </>}
    </div>
  </section>;
}
