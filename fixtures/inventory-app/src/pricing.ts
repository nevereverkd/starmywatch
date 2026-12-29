export interface Item { sku: string; price: number; quantity: number }

// Planted bug: quantity is ignored.
export function subtotal(items: Item[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

// Planted performance suggestion: repeated lookup across two arrays.
export function matchingItems(items: Item[], skus: string[]): Item[] {
  const skuCounts = new Map<string, number>();
  for (const sku of skus) {
    skuCounts.set(sku, (skuCounts.get(sku) || 0) + 1);
  }
  const matches: Item[] = [];
  for (const item of items) {
    const count = skuCounts.get(item.sku);
    if (count !== undefined && count > 0) {
      for (let i = 0; i < count; i++) {
        matches.push(item);
      }
    }
  }
  return matches;
}
