import test from "node:test";
import assert from "node:assert/strict";
import {
  getProductInventoryMovements,
  matchesInventoryProductCategory,
} from "./inventoryProductMovements.js";

const month = "2026-12";
const baseStock = (overrides = {}) => ({
  id: "stock-row",
  productId: "rose-oil",
  branchId: "branch-a",
  businessDate: "2026-12-05",
  createdAt: "2026-12-05T12:00:00.000Z",
  quantity: 1,
  direction: "IN",
  type: "purchase",
  movementType: "PURCHASE",
  movementSource: "PURCHASE",
  ...overrides,
});

test("purchase categories match the same groups as the Purchases grid", () => {
  assert.equal(matchesInventoryProductCategory({ category: "French" }, "french"), true);
  assert.equal(matchesInventoryProductCategory({ category: "Oriental-A" }, "oriental"), true);
  assert.equal(matchesInventoryProductCategory({ category: "Oriental-C" }, "oriental"), true);
  assert.equal(matchesInventoryProductCategory({ category: "Makhmaria" }, "body"), true);
  assert.equal(matchesInventoryProductCategory({ category: "Musk" }, "body"), true);
  assert.equal(matchesInventoryProductCategory({ category: "Original" }, "original"), true);
  assert.equal(matchesInventoryProductCategory({ type: "container" }, "containers"), true);
  assert.equal(matchesInventoryProductCategory({ category: "French" }, "containers"), false);
});

test("custom purchase category only matches ready products with the same key", () => {
  assert.equal(matchesInventoryProductCategory({ type: "product", customCategoryKey: "body-mist" }, "custom:body-mist"), true);
  assert.equal(matchesInventoryProductCategory({ type: "container", customCategoryKey: "body-mist" }, "custom:body-mist"), false);
  assert.equal(matchesInventoryProductCategory({ type: "product", customCategoryKey: "other" }, "custom:body-mist"), false);
});

test("product details split active stock, transfer and adjustment movements by direction", () => {
  const stockRows = [
    baseStock({ id: "purchase-1", quantity: 10 }),
    baseStock({ id: "sale-1", quantity: 5, direction: "OUT", type: "sale", movementType: "SALE", movementSource: "SALE" }),
    baseStock({ id: "waste-1", quantity: 1, direction: "OUT", type: "waste", movementType: "WASTE", movementSource: "WASTE", wasteType: "damage", note: "broken bottle" }),
    baseStock({ id: "refund-1", quantity: 2, direction: "IN", type: "refund", movementType: "REFUND", movementSource: "REFUND" }),
    baseStock({ id: "old-month", quantity: 99, businessDate: "2026-11-30" }),
  ];
  const transfers = [
    { id: "transfer-in", productId: "rose-oil", qty: 4, fromBranch: "branch-b", toBranch: "branch-a", transferDate: "2026-12-07" },
    { id: "transfer-out", productId: "rose-oil", qty: 6, fromBranch: "branch-a", toBranch: "branch-c", transferDate: "2026-12-08" },
    { id: "transfer-reversed", productId: "rose-oil", qty: 40, fromBranch: "branch-a", toBranch: "branch-c", transferDate: "2026-12-09", reversed: true },
  ];
  const adjustments = [
    { id: "adjust-in", productId: "rose-oil", qty: 3, adjustType: "increase", businessDate: "2026-12-10" },
    { id: "adjust-out", productId: "rose-oil", qty: 2, adjustType: "decrease", businessDate: "2026-12-11" },
    { id: "adjust-reversed", productId: "rose-oil", qty: 50, adjustType: "increase", businessDate: "2026-12-12", reversed: true },
  ];

  const result = getProductInventoryMovements({
    productId: "rose-oil",
    stockRows,
    transfers,
    adjustments,
    branchId: "branch-a",
    monthKey: month,
  });

  assert.equal(result.incoming.reduce((sum, item) => sum + item.quantity, 0), 19);
  assert.equal(result.outgoing.reduce((sum, item) => sum + item.quantity, 0), 14);
  assert.equal(result.outgoing.find((item) => item.id === "waste-1")?.label, "waste");
  assert.equal(result.outgoing.find((item) => item.id === "waste-1")?.wasteType, "damage");
  assert.equal(result.outgoing.some((item) => item.id === "transfer-reversed"), false);
  assert.equal(result.incoming.some((item) => item.id === "adjust-reversed"), false);
});

test("purchase undo and cancelled invoice pairs are excluded from active details", () => {
  const stockRows = [
    baseStock({ id: "purchase-undone", quantity: 20, referenceId: "purchase-x" }),
    baseStock({ id: "purchase-undo", quantity: 20, direction: "OUT", type: "purchase_undo", movementType: "PURCHASE_UNDO", movementSource: "PURCHASE", referenceId: "purchase-x" }),
    baseStock({ id: "sale-cancelled", quantity: 8, direction: "OUT", type: "sale", movementType: "SALE", invoiceDocId: "invoice-x" }),
    baseStock({ id: "cancel-in", quantity: 8, direction: "IN", type: "invoice_cancel", movementType: "INVOICE_CANCEL", invoiceDocId: "invoice-x" }),
    baseStock({ id: "resell", quantity: 3, direction: "OUT", type: "resell", movementType: "RETURN_RESALE" }),
    baseStock({ id: "active-sale", quantity: 2, direction: "OUT", type: "sale", movementType: "SALE", invoiceDocId: "invoice-y" }),
  ];

  const result = getProductInventoryMovements({
    productId: "rose-oil",
    stockRows,
    monthKey: month,
    branchId: "branch-a",
  });

  assert.equal(result.incoming.length, 0);
  assert.deepEqual(result.outgoing.map((item) => item.id), ["active-sale"]);
});

test("all-branches mode does not count internal transfers as company-wide in/out", () => {
  const result = getProductInventoryMovements({
    productId: "rose-oil",
    transfers: [
      { id: "transfer", productId: "rose-oil", qty: 5, fromBranch: "branch-a", toBranch: "branch-b", transferDate: "2026-12-05" },
    ],
    branchId: "all",
    monthKey: month,
  });
  assert.deepEqual(result, { incoming: [], outgoing: [] });
});
