import test from "node:test";
import assert from "node:assert/strict";
import { buildInventoryConsumption } from "./inventoryConsumption.js";

test("inventory consumption counts only sold, raw-item returns and waste", () => {
  const result = buildInventoryConsumption({
    branches: [{ id: "branch-a", name: "Branch A" }, { id: "branch-b", name: "Branch B" }],
    products: [
      { id: "oil-a", name: "Oil A", type: "oil", oilCategory: "Oriental", pricingTier: "A", category: "Oriental-A" },
      { id: "bottle-50", name: "Bottle 50ml", type: "container", subCategory: "bottle", category: "container" },
    ],
    stock: [
      { id: "sale-oil", productId: "oil-a", branchId: "branch-a", quantity: 120, productType: "RAW_OIL", movementType: "SALE", direction: "OUT", unit: "ML" },
      { id: "refund-oil", productId: "oil-a", branchId: "branch-a", quantity: 20, productType: "RAW_OIL", movementType: "REFUND", direction: "IN", unit: "ML" },
      { id: "waste-oil", productId: "oil-a", branchId: "branch-a", quantity: 5, movementType: "WASTE", direction: "OUT" },
      { id: "sale-container", productId: "bottle-50", branchId: "branch-a", quantity: 10, productType: "CONTAINER", movementType: "SALE", direction: "OUT", unit: "PCS" },
      { id: "purchase-undo", productId: "bottle-50", branchId: "branch-a", quantity: 2, movementType: "PURCHASE_UNDO", direction: "OUT" },
      { id: "legacy-transfer-out", productId: "oil-a", branchId: "branch-a", quantity: 15, movementType: "TRANSFER_OUT", direction: "OUT" },
    ],
    adjustments: [
      { id: "decrease-oil", productId: "oil-a", branchId: "branch-a", qty: 3, adjustType: "decrease", reversed: false },
      { id: "increase-oil", productId: "oil-a", branchId: "branch-a", qty: 7, adjustType: "increase", reversed: false },
      { id: "reversed-adjustment", productId: "oil-a", branchId: "branch-a", qty: 99, adjustType: "decrease", reversed: true },
    ],
    transfers: [{ id: "transfer-oil", productId: "oil-a", fromBranch: "branch-a", toBranch: "branch-b", qty: 15, reversed: false }],
  });

  assert.equal(result.oilSummary.salesOut, 120);
  assert.equal(result.oilSummary.returnedToStock, 20);
  assert.equal(result.oilSummary.wasteOut, 5);
  assert.equal(result.oilSummary.operationalConsumption, 105);
  assert.equal(result.oilCategoryRows[0].name, "Oriental A");
  assert.equal(result.containerSummary.salesOut, 10);
  assert.equal(result.containerSummary.operationalConsumption, 10);
  assert.equal(result.oilProductRows[0].name, "Oil A");
  assert.equal(result.containerProductRows[0].name, "Bottle 50ml");
  assert.equal(result.containerProductRows[0].category, "bottle");
});

test("returns of ready products do not count as raw-oil or empty-container returns", () => {
  const result = buildInventoryConsumption({
    branches: [{ id: "branch-a", name: "Branch A" }],
    products: [
      { id: "oil-a", name: "French Oil", type: "oil", oilCategory: "French" },
      { id: "ready-burberry", name: "Burberry Her", type: "product", category: "French" },
      { id: "bottle-50", name: "Bottle 50ml", type: "container", subCategory: "bottle" },
    ],
    stock: [
      { productId: "oil-a", branchId: "branch-a", quantity: 80, movementType: "SALE", direction: "OUT", productType: "RAW_OIL" },
      { productId: "oil-a", branchId: "branch-a", quantity: 5, movementType: "REFUND", direction: "IN", productType: "RAW_OIL" },
      // Even if the returned perfume movement metadata says CONTAINER, it is a ready product ID.
      // Legacy metadata can incorrectly say CONTAINER; the catalogue says this is a ready perfume.
      { productId: "ready-burberry", branchId: "branch-a", quantity: 1, movementType: "SALE", direction: "OUT", productType: "CONTAINER", productName: "Burberry Her" },
      { productId: "ready-burberry", branchId: "branch-a", quantity: 1, movementType: "EXCHANGE_RETURN", direction: "IN", productType: "READY_PRODUCT", productName: "Burberry Her" },
      // The sale line name is a perfume, but the SKU points to the real bottle catalogue item.
      { productId: "bottle-50", branchId: "branch-a", quantity: 1, movementType: "SALE", direction: "OUT", productType: "CONTAINER", productName: "Roberto Cavalli" },
      // A container SKU return is not a meaningful return for a ready perfume in this business flow.
      { productId: "bottle-50", branchId: "branch-a", quantity: 1, movementType: "EXCHANGE_RETURN", direction: "IN", productType: "CONTAINER" },
    ],
    // returned_items are finished-goods records, not raw-oil stock movements.
    returnedItems: [{ id: "returned-ready-item", productName: "Burberry Her", status: "available" }],
  });

  assert.equal(result.oilSummary.salesOut, 80);
  assert.equal(result.oilSummary.returnedToStock, 5);
  assert.equal(result.oilSummary.operationalConsumption, 75);
  assert.equal(result.containerRows.length, 1);
  assert.equal(result.containerRows[0].productName, "Bottle 50ml");
  assert.equal(result.containerSummary.salesOut, 1);
  assert.equal(result.containerSummary.returnedToStock, 0);
  assert.equal(result.containerSummary.operationalConsumption, 1);
  assert.equal(result.oilRows.some((row) => row.productId === "ready-burberry"), false);
});

test("consumption keeps oil and containers in separate units", () => {
  const result = buildInventoryConsumption({
    products: [
      { id: "oil", type: "oil", name: "French Oil", oilCategory: "French" },
      { id: "bottle", type: "container", name: "Bottle 30ml", subCategory: "bottle" },
    ],
    stock: [
      { productId: "oil", branchId: "b1", quantity: 50, movementType: "SALE", direction: "OUT" },
      { productId: "bottle", branchId: "b1", quantity: 2, movementType: "SALE", direction: "OUT" },
    ],
    transfers: [
      { productId: "oil", fromBranch: "b1", toBranch: "b2", qty: 10, reversed: true },
    ],
  });
  assert.equal(result.oilSummary.operationalConsumption, 50);
  assert.equal(result.containerSummary.operationalConsumption, 2);
});

test("transfer-only inventory movements do not appear as consumption", () => {
  const result = buildInventoryConsumption({
    branches: [{ id: "branch-a", name: "Branch A" }],
    products: [{ id: "oil", type: "oil", name: "Oil" }],
    transfers: [{ productId: "oil", fromBranch: "branch-b", toBranch: "branch-a", qty: 12 }],
  });

  assert.equal(result.oilRows.length, 0);
  assert.equal(result.containerRows.length, 0);
  assert.equal(result.oilSummary.operationalConsumption, 0);
});


test("transaction reversal offsets the original oil and container sale consumption", () => {
  const result = buildInventoryConsumption({
    products: [
      { id: "oil-m", type: "oil", name: "Mawdawi", oilCategory: "Oriental-B" },
      { id: "bottle-100", type: "container", name: "Bottle 100ml", subCategory: "bottle" },
    ],
    stock: [
      { productId: "oil-m", branchId: "rehab", quantity: 37, movementType: "SALE", direction: "OUT", productType: "RAW_OIL", unit: "ML" },
      { productId: "bottle-100", branchId: "rehab", quantity: 1, movementType: "SALE", direction: "OUT", productType: "CONTAINER", unit: "PCS" },
      { productId: "oil-m", branchId: "rehab", quantity: 37, movementType: "TRANSACTION_REVERSAL", direction: "IN", productType: "RAW_OIL", unit: "ML" },
      { productId: "bottle-100", branchId: "rehab", quantity: 1, movementType: "TRANSACTION_REVERSAL", direction: "IN", productType: "CONTAINER", unit: "PCS" },
    ],
  });

  assert.equal(result.oilSummary.operationalConsumption, 0);
  assert.equal(result.containerSummary.operationalConsumption, 0);
});
