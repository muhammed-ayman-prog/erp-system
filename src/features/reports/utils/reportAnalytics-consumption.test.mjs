import test from "node:test";
import assert from "node:assert/strict";
import { aggregateUsage } from "./reportAnalytics.js";

const range = { from: "2026-12-01", to: "2026-12-31" };

test("legacy container usage does not subtract a returned ready product or container SKU", () => {
  const products = new Map([
    ["bottle-50", { id: "bottle-50", name: "Bottle 50ml", type: "container" }],
    ["ready-perfume", { id: "ready-perfume", name: "Burberry Her", type: "product" }],
  ]);
  const stock = [
    { id: "sale-bottle", productId: "bottle-50", branchId: "branch-a", businessDate: "2026-12-05", quantity: 5, movementType: "SALE", direction: "OUT" },
    { id: "return-bottle", productId: "bottle-50", branchId: "branch-a", businessDate: "2026-12-05", quantity: 1, movementType: "EXCHANGE_RETURN", direction: "IN" },
    { id: "return-ready", productId: "ready-perfume", branchId: "branch-a", businessDate: "2026-12-05", quantity: 1, movementType: "EXCHANGE_RETURN", direction: "IN" },
  ];

  const rows = aggregateUsage(stock, products, range, "container", new Map());
  assert.equal(rows.length, 1);
  assert.equal(rows[0].outQuantity, 5);
  assert.equal(rows[0].returnedQuantity, 0);
  assert.equal(rows[0].quantity, 5);
});

test("legacy oil usage still subtracts a return of the raw-oil SKU", () => {
  const products = new Map([
    ["oil-french", { id: "oil-french", name: "French Oil", type: "oil" }],
  ]);
  const stock = [
    { id: "sale-oil", productId: "oil-french", branchId: "branch-a", businessDate: "2026-12-05", quantity: 100, movementType: "SALE", direction: "OUT" },
    { id: "return-oil", productId: "oil-french", branchId: "branch-a", businessDate: "2026-12-05", quantity: 10, movementType: "REFUND", direction: "IN" },
  ];

  const rows = aggregateUsage(stock, products, range, "oil", new Map());
  assert.equal(rows.length, 1);
  assert.equal(rows[0].outQuantity, 100);
  assert.equal(rows[0].returnedQuantity, 10);
  assert.equal(rows[0].quantity, 90);
});
