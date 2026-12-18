import test from "node:test";
import assert from "node:assert/strict";
import {
  buildInventoryMovementStats,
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

const sum = (rows) => rows.reduce((total, row) => total + row.quantity, 0);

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

test("popup keeps both sides of purchase undo, invoice cancellation, refunds and exchanges", () => {
  const stockRows = [
    baseStock({ id: "purchase", quantity: 10 }),
    baseStock({ id: "purchase-undo", quantity: 10, direction: "OUT", type: "purchase_undo", movementType: "PURCHASE_UNDO" }),
    baseStock({ id: "cancelled-sale", quantity: 5, direction: "OUT", type: "sale", movementType: "SALE", invoiceDocId: "invoice-cancelled" }),
    baseStock({ id: "invoice-cancel", quantity: 5, direction: "IN", type: "cancel", movementType: "INVOICE_CANCEL", invoiceDocId: "invoice-cancelled" }),
    baseStock({ id: "refund", quantity: 2, direction: "IN", type: "refund", movementType: "REFUND" }),
    baseStock({ id: "exchange-return", quantity: 3, direction: "IN", type: "exchange", movementType: "EXCHANGE_RETURN" }),
    baseStock({ id: "exchange-replacement", quantity: 4, direction: "OUT", type: "sale", movementType: "SALE", movementSource: "EXCHANGE" }),
    baseStock({ id: "waste", quantity: 1, direction: "OUT", type: "waste", movementType: "WASTE", wasteType: "damage" }),
    baseStock({ id: "returned-resale", quantity: 7, direction: "OUT", type: "resell", movementType: "RETURN_RESALE" }),
  ];

  const result = getProductInventoryMovements({
    productId: "rose-oil",
    stockRows,
    branchId: "branch-a",
    monthKey: month,
  });

  assert.ok(result.incoming.some((row) => row.id === "stock-purchase"));
  assert.ok(result.incoming.some((row) => row.id === "stock-invoice-cancel"));
  assert.ok(result.incoming.some((row) => row.id === "stock-refund"));
  assert.ok(result.incoming.some((row) => row.id === "stock-exchange-return"));
  assert.equal(result.incoming.find((row) => row.id === "stock-purchase-undo"), undefined);
  assert.ok(result.outgoing.some((row) => row.id === "stock-purchase-undo"));
  assert.ok(result.outgoing.some((row) => row.id === "stock-cancelled-sale"));
  assert.ok(result.incoming.some((row) => row.id === "stock-invoice-cancel"));
  assert.ok(result.incoming.some((row) => row.id === "stock-exchange-return"));
  assert.ok(result.outgoing.some((row) => row.id === "stock-exchange-replacement"));
  assert.ok(result.outgoing.some((row) => row.id === "stock-waste" && row.wasteType === "damage"));
  assert.equal([...result.incoming, ...result.outgoing].some((row) => row.id.includes("returned-resale")), false);
});

test("reversed transfers and adjustments show the original and the opposite reversal row", () => {
  const transfers = [
    {
      id: "transfer-a-to-b",
      productId: "rose-oil",
      qty: 5,
      fromBranch: "branch-a",
      toBranch: "branch-b",
      businessDate: "2026-12-01",
      createdAt: "2026-12-01T12:00:00.000Z",
      reversed: true,
      reversedAt: "2026-12-15T12:00:00.000Z",
      reversedBusinessDate: "2026-12-15",
      reversedByName: "Owner",
    },
  ];
  const adjustments = [
    {
      id: "adjust-up",
      productId: "rose-oil",
      branchId: "branch-a",
      qty: 3,
      adjustType: "increase",
      businessDate: "2026-12-02",
      createdAt: "2026-12-02T12:00:00.000Z",
      reversed: true,
      reversedAt: "2026-12-16T12:00:00.000Z",
      reversedBusinessDate: "2026-12-16",
      reversedByName: "Owner",
    },
    {
      id: "adjust-down",
      productId: "rose-oil",
      branchId: "branch-a",
      qty: 2,
      adjustType: "decrease",
      businessDate: "2026-12-03",
      createdAt: "2026-12-03T12:00:00.000Z",
      reversed: true,
      reversedAt: "2026-12-17T12:00:00.000Z",
      reversedBusinessDate: "2026-12-17",
    },
  ];

  const fromBranch = getProductInventoryMovements({
    productId: "rose-oil", transfers, adjustments, branchId: "branch-a", monthKey: month,
  });
  const toBranch = getProductInventoryMovements({
    productId: "rose-oil", transfers, branchId: "branch-b", monthKey: month,
  });

  assert.ok(fromBranch.outgoing.some((row) => row.id === "transfer-transfer-a-to-b" && row.reversedOriginal));
  assert.ok(fromBranch.incoming.some((row) => row.id === "transfer-reversal-transfer-a-to-b" && row.reversal && row.date === "2026-12-15"));
  assert.ok(toBranch.incoming.some((row) => row.id === "transfer-transfer-a-to-b"));
  assert.ok(toBranch.outgoing.some((row) => row.id === "transfer-reversal-transfer-a-to-b"));
  assert.ok(fromBranch.incoming.some((row) => row.id === "adjustment-reversal-adjust-up" && row.direction === "OUT") === false);
  assert.ok(fromBranch.outgoing.some((row) => row.id === "adjustment-reversal-adjust-up"));
  assert.ok(fromBranch.incoming.some((row) => row.id === "adjustment-reversal-adjust-down"));
  assert.equal(fromBranch.outgoing.find((row) => row.id === "adjustment-reversal-adjust-up")?.actor, "Owner");
});

test("a reversal in the selected month appears even when its original transfer was in an earlier month", () => {
  const result = getProductInventoryMovements({
    productId: "rose-oil",
    branchId: "branch-a",
    monthKey: month,
    transfers: [{
      id: "nov-transfer",
      productId: "rose-oil",
      qty: 6,
      fromBranch: "branch-a",
      toBranch: "branch-b",
      businessDate: "2026-11-30",
      createdAt: "2026-11-30T12:00:00.000Z",
      reversed: true,
      reversedAt: "2026-12-03T12:00:00.000Z",
      reversedBusinessDate: "2026-12-03",
    }],
  });

  assert.equal(result.outgoing.length, 0);
  assert.equal(result.incoming.length, 1);
  assert.equal(result.incoming[0].id, "transfer-reversal-nov-transfer");
  assert.equal(result.incoming[0].date, "2026-12-03");
});

test("legacy reversed transfers without reversal metadata are shown with an estimated date", () => {
  const result = getProductInventoryMovements({
    productId: "rose-oil",
    branchId: "branch-a",
    monthKey: month,
    transfers: [{
      id: "legacy-transfer",
      productId: "rose-oil",
      qty: 2,
      fromBranch: "branch-a",
      toBranch: "branch-b",
      businessDate: "2026-12-07",
      createdAt: "2026-12-07T12:00:00.000Z",
      reversed: true,
    }],
  });

  const reversal = result.incoming.find((row) => row.reversal);
  assert.ok(reversal);
  assert.equal(reversal.date, "2026-12-07");
  assert.equal(reversal.dateEstimated, true);
});

test("all-branches mode displays internal transfers separately, without inflating in/out", () => {
  const result = getProductInventoryMovements({
    productId: "rose-oil",
    transfers: [
      { id: "transfer", productId: "rose-oil", qty: 5, fromBranch: "branch-a", toBranch: "branch-b", businessDate: "2026-12-05" },
    ],
    branchId: "all",
    monthKey: month,
  });
  assert.equal(result.incoming.length, 0);
  assert.equal(result.outgoing.length, 0);
  assert.equal(result.internalTransfers.length, 1);
  assert.equal(result.internalTransfers[0].direction, "INTERNAL");
});

test("assigned multi-branch view nets transfers within the assigned scope and shows boundary transfers", () => {
  const result = getProductInventoryMovements({
    productId: "rose-oil",
    branchId: "__all_assigned__",
    branchIds: ["branch-a", "branch-b"],
    monthKey: month,
    transfers: [
      { id: "inside", productId: "rose-oil", qty: 3, fromBranch: "branch-a", toBranch: "branch-b", businessDate: "2026-12-01" },
      { id: "incoming", productId: "rose-oil", qty: 4, fromBranch: "branch-c", toBranch: "branch-a", businessDate: "2026-12-02" },
      { id: "outgoing", productId: "rose-oil", qty: 5, fromBranch: "branch-b", toBranch: "branch-d", businessDate: "2026-12-03" },
    ],
  });

  assert.equal(result.internalTransfers.length, 1);
  assert.equal(result.incoming.length, 1);
  assert.equal(result.incoming[0].id, "transfer-incoming");
  assert.equal(result.outgoing.length, 1);
  assert.equal(result.outgoing[0].id, "transfer-outgoing");
});

test("stock transaction reversal shows original reversed row and its explicit reversal ledger row", () => {
  const stockRows = [
    baseStock({ id: "original-sale", quantity: 4, direction: "OUT", type: "sale", movementType: "SALE", isReversed: true, status: "reversed", reversedAt: "2026-12-10T12:00:00.000Z", transactionReversalId: "rev-1" }),
    baseStock({ id: "sale-reversal", quantity: 4, direction: "IN", type: "reversal", movementType: "TRANSACTION_REVERSAL", isReversalMovement: true, transactionReversalId: "rev-1" }),
  ];

  const result = getProductInventoryMovements({ productId: "rose-oil", stockRows, branchId: "branch-a", monthKey: month });
  assert.ok(result.outgoing.some((row) => row.id === "stock-original-sale" && row.reversedOriginal));
  assert.ok(result.incoming.some((row) => row.id === "stock-sale-reversal" && row.label === "reversal"));
});

test("inventory card movement totals use the same ledger and keep reversals in their actual month", () => {
  const stockRows = [
    baseStock({ id: "opening-purchase", quantity: 10, businessDate: "2026-11-25" }),
    baseStock({ id: "purchase-undo", quantity: 2, direction: "OUT", type: "purchase_undo", movementType: "PURCHASE_UNDO" }),
    baseStock({ id: "cancelled-sale", quantity: 4, direction: "OUT", type: "sale", movementType: "SALE", invoiceDocId: "invoice-1" }),
    baseStock({ id: "invoice-cancel", quantity: 4, direction: "IN", type: "cancel", movementType: "INVOICE_CANCEL", invoiceDocId: "invoice-1" }),
  ];
  const transfers = [
    { id: "in", productId: "rose-oil", qty: 3, fromBranch: "branch-b", toBranch: "branch-a", businessDate: "2026-12-05" },
    { id: "reversed-out", productId: "rose-oil", qty: 2, fromBranch: "branch-a", toBranch: "branch-b", businessDate: "2026-12-07", reversed: true, reversedAt: "2026-12-09T12:00:00.000Z", reversedBusinessDate: "2026-12-09" },
  ];
  const adjustments = [
    { id: "increase", productId: "rose-oil", branchId: "branch-a", qty: 1, adjustType: "increase", businessDate: "2026-12-06" },
  ];

  const stats = buildInventoryMovementStats({ stockRows, transfers, adjustments, branchId: "branch-a", monthKey: month });
  assert.equal(stats["rose-oil"].opening, 10);
  assert.equal(stats["rose-oil"].inQty, 10);
  assert.equal(stats["rose-oil"].outQty, 8);
  assert.equal(stats["rose-oil"].closing, 12);
});

test("a legacy reversed adjustment remains visible with a reversal row", () => {
  const result = getProductInventoryMovements({
    productId: "rose-oil",
    adjustments: [{ id: "old-adjust", productId: "rose-oil", branchId: "branch-a", qty: 3, adjustType: "decrease", businessDate: "2026-12-04", reversed: true }],
    branchId: "branch-a",
    monthKey: month,
  });
  assert.ok(result.outgoing.some((row) => row.id === "adjustment-old-adjust" && row.reversedOriginal));
  assert.ok(result.incoming.some((row) => row.id === "adjustment-reversal-old-adjust" && row.dateEstimated));
});


test("legacy transferDate fallback and legacy stock transfer/adjustment types are categorized", () => {
  const result = getProductInventoryMovements({
    productId: "rose-oil",
    branchId: "branch-a",
    monthKey: month,
    stockRows: [
      baseStock({ id: "legacy-transfer-in", quantity: 6, type: "transfer_in", movementType: "TRANSFER_IN", direction: "IN" }),
      baseStock({ id: "legacy-adjust-down", quantity: 2, type: "adjust_decrease", movementType: "ADJUST_DECREASE", direction: "OUT" }),
    ],
    transfers: [{
      id: "legacy-transfer-date", productId: "rose-oil", qty: 3,
      fromBranch: "branch-b", toBranch: "branch-a",
      transferDate: "2026-12-09", createdAt: "2026-12-08T22:00:00.000Z",
    }],
  });

  assert.ok(result.incoming.some((row) => row.id === "stock-legacy-transfer-in" && row.label === "transferIn"));
  assert.ok(result.incoming.some((row) => row.id === "transfer-legacy-transfer-date" && row.date === "2026-12-09"));
  assert.ok(result.outgoing.some((row) => row.id === "stock-legacy-adjust-down" && row.label === "adjustmentDecrease"));
});


test("transfer edit history records the stock delta and reverses the final quantity", () => {
  const transfer = {
    id: "edited-transfer", productId: "rose-oil", qty: 8,
    fromBranch: "branch-a", toBranch: "branch-b",
    businessDate: "2026-12-01", createdAt: "2026-12-01T12:00:00.000Z",
    editHistory: [{
      fromQty: 5, toQty: 8, businessDate: "2026-12-10",
      editedAt: "2026-12-10T12:00:00.000Z", editedByName: "Owner",
    }],
    reversed: true, reversedBusinessDate: "2026-12-15",
    reversedAt: "2026-12-15T12:00:00.000Z", reversedByName: "Owner",
  };

  const result = getProductInventoryMovements({
    productId: "rose-oil", branchId: "branch-a", monthKey: month, transfers: [transfer],
  });

  assert.equal(result.outgoing.find((row) => row.id === "transfer-edited-transfer")?.quantity, 5);
  assert.equal(result.outgoing.find((row) => row.label === "transferEdit")?.quantity, 3);
  assert.equal(result.incoming.find((row) => row.reversal)?.quantity, 8);
  assert.equal(result.incoming.find((row) => row.reversal)?.actor, "Owner");
});

test("adjustment edit history displays only the actual delta and reversal of the final quantity", () => {
  const result = getProductInventoryMovements({
    productId: "rose-oil", branchId: "branch-a", monthKey: month,
    adjustments: [{
      id: "edited-adjustment", productId: "rose-oil", branchId: "branch-a",
      qty: 5, adjustType: "decrease", businessDate: "2026-12-02",
      createdAt: "2026-12-02T12:00:00.000Z",
      editHistory: [{
        fromQty: 3, toQty: 5, businessDate: "2026-12-11",
        editedAt: "2026-12-11T12:00:00.000Z", editedByName: "Owner",
      }],
      reversed: true, reversedAt: "2026-12-16T12:00:00.000Z",
      reversedBusinessDate: "2026-12-16",
    }],
  });

  assert.equal(result.outgoing.find((row) => row.id === "adjustment-edited-adjustment")?.quantity, 3);
  assert.equal(result.outgoing.find((row) => row.label === "adjustmentEdit")?.quantity, 2);
  assert.equal(result.incoming.find((row) => row.reversal)?.quantity, 5);
});

test("movement totals match edited transfer history and its later reversal", () => {
  const stats = buildInventoryMovementStats({
    branchId: "branch-a", monthKey: month,
    transfers: [{
      id: "edited-transfer", productId: "rose-oil", qty: 8,
      fromBranch: "branch-a", toBranch: "branch-b",
      businessDate: "2026-12-01", createdAt: "2026-12-01T12:00:00.000Z",
      editHistory: [{ fromQty: 5, toQty: 8, businessDate: "2026-12-10", editedAt: "2026-12-10T12:00:00.000Z" }],
      reversed: true, reversedBusinessDate: "2026-12-15", reversedAt: "2026-12-15T12:00:00.000Z",
    }],
  });

  assert.equal(stats["rose-oil"].outQty, 8);
  assert.equal(stats["rose-oil"].inQty, 8);
  assert.equal(stats["rose-oil"].closing, 0);
});


test("purchase edit increases and decreases appear in their real stock directions", () => {
  const result = getProductInventoryMovements({
    productId: "rose-oil", branchId: "branch-a", monthKey: month,
    stockRows: [
      baseStock({ id: "purchase-edit-up", quantity: 4, type: "purchase_edit_increase", movementType: "PURCHASE_EDIT_INCREASE", movementSource: "PURCHASE", direction: "IN" }),
      baseStock({ id: "purchase-edit-down", quantity: 2, type: "purchase_edit_decrease", movementType: "PURCHASE_EDIT_DECREASE", movementSource: "PURCHASE", direction: "OUT" }),
    ],
  });

  assert.ok(result.incoming.some((row) => row.id === "stock-purchase-edit-up" && row.label === "purchaseEditIncrease" && row.quantity === 4));
  assert.ok(result.outgoing.some((row) => row.id === "stock-purchase-edit-down" && row.label === "purchaseEditDecrease" && row.quantity === 2));
});
