import test from "node:test";
import assert from "node:assert/strict";
import {
  getCancelledSaleInvoicePairs,
  getUndonePurchaseReferenceIds,
  shouldIncludeInventoryStockMovement,
} from "./inventoryMovementFilters.js";

const purchaseRows = [
  {
    productId: "vanilla-powder",
    quantity: 37,
    direction: "IN",
    movementType: "PURCHASE",
    movementSource: "PURCHASE",
    referenceId: "purchase-cancelled-37",
  },
  {
    productId: "vanilla-powder",
    quantity: 5,
    direction: "IN",
    movementType: "PURCHASE_EDIT_INCREASE",
    movementSource: "PURCHASE",
    referenceId: "purchase-cancelled-37",
  },
  {
    productId: "vanilla-powder",
    quantity: 42,
    direction: "OUT",
    movementType: "PURCHASE_UNDO",
    movementSource: "PURCHASE",
    type: "purchase_undo",
    referenceId: "purchase-cancelled-37",
  },
];

const cancelledSaleRows = [
  {
    productId: "فانيليا_بودر",
    quantity: 37,
    direction: "OUT",
    type: "sale",
    movementType: "SALE",
    movementSource: "SALE",
    invoiceDocId: "BcuRnViPmUlhdBfqhBLN",
    invoiceNumber: "CITY 2-0015",
  },
  {
    productId: "فانيليا_بودر",
    quantity: 37,
    direction: "IN",
    type: "cancel",
    movementType: "INVOICE_CANCEL",
    movementSource: "INVOICE_CANCEL",
    invoiceDocId: "BcuRnViPmUlhdBfqhBLN",
    invoiceId: "CITY 2-0015",
  },
];

test("finds undone purchase IDs from their stock reversal movements", () => {
  const ids = getUndonePurchaseReferenceIds(purchaseRows);

  assert.equal(ids.size, 1);
  assert.equal(ids.has("purchase-cancelled-37"), true);
});

test("excludes original, edited, and undo movements for an undone purchase", () => {
  const ids = getUndonePurchaseReferenceIds(purchaseRows);

  assert.deepEqual(
    purchaseRows.map((row) => shouldIncludeInventoryStockMovement(row, ids)),
    [false, false, false]
  );
});

test("keeps active purchases and movements from other sources", () => {
  const ids = getUndonePurchaseReferenceIds(purchaseRows);
  const activePurchase = {
    movementType: "PURCHASE",
    movementSource: "PURCHASE",
    referenceId: "purchase-active",
  };
  const sale = {
    movementType: "SALE",
    movementSource: "SALES",
    referenceId: "sale-1",
  };
  const returnMovement = {
    movementType: "RETURN",
    movementSource: "RETURNS",
    referenceId: "return-1",
  };

  assert.equal(shouldIncludeInventoryStockMovement(activePurchase, ids), true);
  assert.equal(shouldIncludeInventoryStockMovement(sale, ids), true);
  assert.equal(shouldIncludeInventoryStockMovement(returnMovement, ids), true);
});

test("does not hide purchase movements without an undo reference", () => {
  assert.equal(
    shouldIncludeInventoryStockMovement({
      movementType: "PURCHASE",
      movementSource: "PURCHASE",
      quantity: 12,
    }),
    true
  );
});

test("ignores malformed undo rows without a purchase reference", () => {
  const ids = getUndonePurchaseReferenceIds([
    { movementType: "PURCHASE_UNDO", movementSource: "PURCHASE" },
  ]);

  assert.equal(ids.size, 0);
});

test("matches the original 37-unit cancelled-purchase regression", () => {
  const movements = [
    { quantity: 117, direction: "IN", movementType: "PURCHASE", movementSource: "PURCHASE", referenceId: "purchase-117" },
    { quantity: 125, direction: "IN", movementType: "PURCHASE", movementSource: "PURCHASE", referenceId: "purchase-125" },
    { quantity: 37, direction: "IN", movementType: "PURCHASE", movementSource: "PURCHASE", referenceId: "purchase-void-37" },
    { quantity: 37, direction: "OUT", movementType: "PURCHASE_UNDO", movementSource: "PURCHASE", type: "purchase_undo", referenceId: "purchase-void-37" },
    { quantity: 230, direction: "OUT", movementType: "SALE", movementSource: "SALES", referenceId: "sales-total" },
  ];
  const undoneIds = getUndonePurchaseReferenceIds(movements);
  const visibleMovements = movements.filter((row) =>
    shouldIncludeInventoryStockMovement(row, undoneIds)
  );
  const inbound = visibleMovements.filter((row) => row.direction === "IN").reduce((sum, row) => sum + row.quantity, 0);
  const outbound = visibleMovements.filter((row) => row.direction === "OUT").reduce((sum, row) => sum + row.quantity, 0);

  assert.equal(inbound, 242);
  assert.equal(outbound, 230);
  assert.equal(inbound - outbound, 12);
});

test("supports the legacy undo_purchase stock type", () => {
  const legacyUndo = {
    productId: "vanilla-powder",
    quantity: 37,
    direction: "OUT",
    type: "undo_purchase",
    referenceId: "legacy-purchase-37",
  };
  const originalPurchase = {
    productId: "vanilla-powder",
    quantity: 37,
    direction: "IN",
    type: "purchase",
    referenceId: "legacy-purchase-37",
  };
  const undoneIds = getUndonePurchaseReferenceIds([legacyUndo, originalPurchase]);

  assert.equal(undoneIds.has("legacy-purchase-37"), true);
  assert.equal(shouldIncludeInventoryStockMovement(originalPurchase, undoneIds), false);
  assert.equal(shouldIncludeInventoryStockMovement(legacyUndo, undoneIds), false);
});

test("detects the real APS cancelled sale from invoiceDocId and productId", () => {
  const pairs = getCancelledSaleInvoicePairs(cancelledSaleRows);

  assert.equal(pairs.size, 1);
  assert.equal(
    pairs.has(JSON.stringify(["BcuRnViPmUlhdBfqhBLN", "فانيليا_بودر"])),
    true
  );
});

test("excludes both sides of a cancelled sale but keeps unrelated sale of same quantity", () => {
  const unrelatedSale = {
    productId: "فانيليا_بودر",
    quantity: 37,
    direction: "OUT",
    type: "sale",
    movementType: "SALE",
    movementSource: "SALE",
    invoiceDocId: "jIqFaxpbEsNGsvAJfDw4",
    invoiceNumber: "CITY 2-0016",
  };
  const rows = [...cancelledSaleRows, unrelatedSale];
  const pairs = getCancelledSaleInvoicePairs(rows);

  assert.deepEqual(
    rows.map((row) => shouldIncludeInventoryStockMovement(row, new Set(), pairs)),
    [false, false, true]
  );
});

test("does not hide an unpaired invoice cancellation or a sale with another product", () => {
  const orphanCancel = {
    productId: "vanilla-powder",
    direction: "IN",
    movementType: "INVOICE_CANCEL",
    invoiceDocId: "invoice-without-sale-row",
  };
  const otherProductSale = {
    productId: "other-product",
    direction: "OUT",
    movementType: "SALE",
    invoiceDocId: "BcuRnViPmUlhdBfqhBLN",
  };
  const rows = [...cancelledSaleRows, orphanCancel, otherProductSale];
  const pairs = getCancelledSaleInvoicePairs(rows);

  assert.equal(shouldIncludeInventoryStockMovement(orphanCancel, new Set(), pairs), true);
  assert.equal(shouldIncludeInventoryStockMovement(otherProductSale, new Set(), pairs), true);
});

test("matches APS 279/267 cancelled-sale regression as 242/230 with net 12", () => {
  const rows = [
    { productId: "فانيليا_بودر", quantity: 117, direction: "IN", movementType: "PURCHASE", movementSource: "PURCHASE", referenceId: "p-117" },
    { productId: "فانيليا_بودر", quantity: 125, direction: "IN", movementType: "PURCHASE", movementSource: "PURCHASE", referenceId: "p-125" },
    ...cancelledSaleRows,
    { productId: "فانيليا_بودر", quantity: 230, direction: "OUT", movementType: "SALE", movementSource: "SALE", invoiceDocId: "other-sales-total" },
  ];
  const cancelledPairs = getCancelledSaleInvoicePairs(rows);
  const visible = rows.filter((row) =>
    shouldIncludeInventoryStockMovement(row, new Set(), cancelledPairs)
  );
  const inbound = visible.filter((row) => row.direction === "IN").reduce((sum, row) => sum + row.quantity, 0);
  const outbound = visible.filter((row) => row.direction === "OUT").reduce((sum, row) => sum + row.quantity, 0);

  assert.equal(inbound, 242);
  assert.equal(outbound, 230);
  assert.equal(inbound - outbound, 12);
});
