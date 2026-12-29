import { generateInventory, type InventoryGenerationEnv } from './generate-inventory';
import { matchingItems, subtotal } from '../../fixtures/inventory-app/src/pricing';
import evidence from './inventory-evidence.json';
import { askAria, type AskEnv } from './ask';
import type { ScheduledController } from '@cloudflare/workers-types';
import { deliverMorningReport, morningReport, type MorningReportEnv } from './morning-report';

type Env = AskEnv & InventoryGenerationEnv & MorningReportEnv & { ASSETS: Fetcher };
type Fetcher = { fetch(request: Request): Promise<Response> };

const avatarAssets: Record<string, string> = {
  '/api/nightshift/avatar/aria-2': '/nightshift-media/avatars/aria2.vrm',
  '/api/nightshift/avatar/sample-b': '/nightshift-media/avatars/sample-b.vrm',
  '/api/nightshift/avatar': '/nightshift-media/avatars/pink-aria.vrm',
};
const emoteAssets: Record<string, string> = {
  '/api/nightshift/emote/idle': '/nightshift-media/emotes/idle.fbx',
  '/api/nightshift/emote/standard-idle': '/nightshift-media/emotes/standard-idle.fbx',
  '/api/nightshift/emote/talking': '/nightshift-media/emotes/talking.fbx',
  '/api/nightshift/emote/hip-hop': '/nightshift-media/emotes/hip-hop.fbx',
  '/api/nightshift/emote/jumping-jacks': '/nightshift-media/emotes/jumping-jacks.fbx',
  '/api/nightshift/emote/victory': '/nightshift-media/emotes/victory.fbx',
};

function inventoryAudit() {
  const first = { sku: 'A', price: 12, quantity: 3 };
  const second = { sku: 'B', price: 8, quantity: 1 };
  const items = [first, second];
  const matches = matchingItems(items, ['B', 'A', 'A', 'missing']);
  const behaviorPassed = matches.length === 3 && matches[0] === first &&
    matches[1] === first && matches[2] === second && subtotal(items) === 44;
  const { benchmark, finding } = evidence;
  const measurement = `${benchmark.baselineMs.toFixed(2)} ms → ${benchmark.candidateMs.toFixed(2)} ms on ${benchmark.items.toLocaleString('en-US')} items (${benchmark.improvementPercent.toFixed(1)}% lower median lookup time).`;
  const findingReceipt = {
    ...finding, scope: 'performance', source: 'Night Shift inventory scan',
    fixable: false, evidence: `Recorded local gate passed. ${measurement}`,
    recommendation: 'Review the Tirion patch and matching regression coverage in GitHub PR #4.',
  };

  return {
    schema: 'nightshift.audit.v2',
    runId: `inventory-${evidence.commit.slice(0, 7)}`,
    project: 'Inventory app',
    startedAt: evidence.recordedAt,
    finishedAt: evidence.recordedAt,
    inventory: { root: 'fixtures/inventory-app' },
    tools: [],
    execution: [
      { id: 'local-typecheck', kind: 'build', state: 'passed', durationMs: 0, mode: 'installed-copy', reason: 'Recorded TypeScript checks passed on both snapshots.' },
      { id: 'hosted-inventory-check', kind: 'test', state: behaviorPassed ? 'passed' : 'failed', durationMs: 0, mode: 'none', reason: 'Hosted fixture check covers subtotal, item order, duplicates and object identity.' },
    ],
    scopes: [{
      scope: 'performance', status: 'completed', findings: [findingReceipt], durationMs: 0, toolCalls: [],
      limitations: ['The benchmark was measured during the recorded local run.'],
      coverage: { languages: ['TypeScript'], method: 'Night Shift scan and local inventory benchmark' },
    }],
    totals: { findings: 1, byStatus: { completed: 1, partial: 0, blocked: 0, failed: 0, 'not-applicable': 0 }, review: 0, autoFixEligible: 0 },
    targetUnchanged: true,
    releaseGate: 'unverified',
    inventoryVerification: { behaviorPassed, measurement, pullRequest: evidence.pullRequest },
  };
}

function embarkoOrigin(request: Request): string | null {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  try {
    return new URL(origin).hostname.endsWith('.embarko.app') ? origin : null;
  } catch {
    return null;
  }
}

function withCors(response: Response, origin: string | null): Response {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Expose-Headers', 'Content-Type, Content-Length');
  headers.set('Vary', 'Origin');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function handleRequest(request: Request, env: Env): Promise<Response> {
    const pathname = new URL(request.url).pathname;
    const mediaPath = avatarAssets[pathname] ?? emoteAssets[pathname];
    if (mediaPath) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Use GET to load ARIA media.', { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      const response = await env.ASSETS.fetch(new Request(new URL(mediaPath, request.url), request));
      if (!response.ok) return response;
      const headers = new Headers(response.headers);
      headers.set('Content-Type', avatarAssets[pathname] ? 'model/gltf-binary' : 'application/octet-stream');
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      headers.set('X-Content-Type-Options', 'nosniff');
      return new Response(response.body, { status: response.status, headers });
    }
    if (pathname === '/api/nightshift/generate-inventory') return generateInventory(request, env);
    if (pathname === '/api/nightshift/ask') return askAria(request, env);
    if (pathname === '/api/nightshift/morning-report') {
      const headers = { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' };
      if (request.method !== 'GET') {
        return new Response('Use GET to preview the morning report.', { status: 405, headers: { ...headers, Allow: 'GET' } });
      }
      const report = morningReport(inventoryAudit().inventoryVerification.behaviorPassed);
      return new Response(`${report.subject}\n\n${report.text}\n`, { headers });
    }
    if (pathname === '/api/nightshift/audit') {
      const headers = { 'Cache-Control': 'no-store' };
      if (request.method !== 'GET') {
        return Response.json({ message: 'Use GET for the inventory audit.' }, { status: 405, headers: { ...headers, Allow: 'GET' } });
      }
      const report = inventoryAudit();
      return Response.json(report, { status: report.inventoryVerification.behaviorPassed ? 200 : 503, headers });
    }
    if (pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(request);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = embarkoOrigin(request);
    if (request.method === 'OPTIONS' && origin) {
      return new Response(null, { status: 204, headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Expose-Headers': 'Content-Type, Content-Length',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      } });
    }
    return withCors(await handleRequest(request, env), origin);
  },
  async scheduled(controller: ScheduledController, env: Env) {
    const result = await deliverMorningReport(env, controller.scheduledTime, inventoryAudit().inventoryVerification.behaviorPassed);
    console.log('Morning report:', result);
  },
};
