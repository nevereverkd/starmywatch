import test from "node:test";
import assert from "node:assert/strict";
import { matchingItems, subtotal } from "../src/pricing.ts";

test("subtotal includes quantity", () => {
  assert.equal(subtotal([{ sku: "A", price: 12, quantity: 3 }]), 36);
});

test("matchingItems preserves item order, duplicate matches and object identity", () => {
  const first = { sku: "A", price: 12, quantity: 3 };
  const second = { sku: "B", price: 8, quantity: 1 };
  const third = { sku: "A", price: 4, quantity: 2 };
  const matches = matchingItems([first, second, third], ["B", "A", "A", "missing"]);
  assert.equal(matches.length, 5);
  for (const [index, item] of [first, first, second, third, third].entries()) {
    assert.strictEqual(matches[index], item);
  }
  assert.deepEqual(matchingItems([first], []), []);
  assert.deepEqual(matchingItems([], ["A"]), []);
});
