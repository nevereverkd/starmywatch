import { isInventoryPlan } from '../src/inventory-plan';
import type { AskEnv } from './ask';

export type InventoryGenerationEnv = Pick<AskEnv, 'ASK_RATE_LIMIT'> & {
  AZURE_INVENTORY_API_KEY?: string;
  AZURE_INVENTORY_ENDPOINT?: string;
  INVENTORY_DEMO_CODE?: string;
};

const model = 'DeepSeek-V4.1-Flash-1017';

export async function generateInventory(request: Request, env: InventoryGenerationEnv) {
  const reply = (body: object, status = 200) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (request.method !== 'POST') return reply({ message: 'Use POST to generate a fix.' }, 405);
  if (!env.AZURE_INVENTORY_ENDPOINT || !env.AZURE_INVENTORY_API_KEY || !env.INVENTORY_DEMO_CODE) {
    return reply({ message: 'Live generation is awaiting presenter setup.' }, 503);
  }
  if (request.headers.get('Authorization') !== `Bearer ${env.INVENTORY_DEMO_CODE}`) {
    return reply({ message: 'Enter the presenter code to generate a live fix.' }, 403);
  }
  if (!(await env.ASK_RATE_LIMIT.limit({ key: 'inventory-generation' })).success) {
    return reply({ message: 'Live generation limit reached. Try again in a minute.' }, 429);
  }

  try {
    const response = await fetch(env.AZURE_INVENTORY_ENDPOINT, {
      method: 'POST',
      headers: { 'api-key': env.AZURE_INVENTORY_API_KEY, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model,
        messages: [{
          role: 'user',
          content: [
            'Replace the nested inventory lookup with a declarative patch that preserves the original output exactly.',
            'For each item in inventory order, count how many times its SKU appears in the request and append that same item once per occurrence.',
            'Example: inventory [A1, B1, A2] with requests [B, A, A] must produce [A1, A1, B1, A2, A2]. The numbers distinguish original item objects.',
            'In the patch schema, match=sku-count keeps multiplicity while match=sku-membership drops duplicates.',
            'order=inventory uses input item order while order=request reorders items by the requests.',
            'Return exactly one JSON object containing match and order. Choose the values that satisfy both invariants.',
          ].join(' '),
        }],
      }),
    });
    if (!response.ok) return reply({ message: `Azure returned HTTP ${response.status}. The verified patch is available below.` }, 502);
    const data = await response.json() as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content?.trim() ?? '';
    const plan: unknown = JSON.parse(content.replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g, ''));
    if (!isInventoryPlan(plan)) return reply({ message: 'DeepSeek returned an unsupported patch.' }, 422);
    return reply({ model, plan: { match: plan.match, order: plan.order } });
  } catch {
    return reply({ message: 'DeepSeek did not return a usable patch. Try again or run the verified backup.' }, 502);
  }
}
