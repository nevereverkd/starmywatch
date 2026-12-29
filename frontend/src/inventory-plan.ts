import type { Item } from './inventory-deepseek';

export type InventoryPlan = {
  match: 'sku-count' | 'sku-membership';
  order: 'inventory' | 'request';
};

export function isInventoryPlan(value: unknown): value is InventoryPlan {
  if (!value || typeof value !== 'object') return false;
  const plan = value as Partial<InventoryPlan>;
  return (plan.match === 'sku-count' || plan.match === 'sku-membership') &&
    (plan.order === 'inventory' || plan.order === 'request');
}

export function applyInventoryPlan(plan: InventoryPlan) {
  return (items: Item[], skus: string[]): Item[] => {
    const counts = new Map<string, number>();
    for (const sku of skus) {
      counts.set(sku, plan.match === 'sku-count' ? (counts.get(sku) ?? 0) + 1 : 1);
    }
    const ordered = plan.order === 'inventory' ? items : [...items].sort(
      (a, b) => skus.indexOf(a.sku) - skus.indexOf(b.sku),
    );
    const matches: Item[] = [];
    for (const item of ordered) {
      for (let n = counts.get(item.sku) ?? 0; n > 0; n--) matches.push(item);
    }
    return matches;
  };
}
