const test = require("node:test");
const assert = require("node:assert/strict");
const { buildPurchaseQuantityChanges } = require("../utils/purchaseEdit");

test("purchase edit calculates additions, removals and quantity changes only", () => {
  const changes = buildPurchaseQuantityChanges(
    [
      { productId: "white-musk", quantity: 20 },
      { productId: "french-rose", quantity: 10 },
      { productId: "crystal-musk", quantity: 5 },
    ],
    [
      { productId: "white-musk", quantity: 15 },
      { productId: "french-rose", quantity: 18 },
      { productId: "new-product", quantity: 12 },
    ]
  );

  assert.deepEqual(changes, [
    { productId: "white-musk", oldQuantity: 20, newQuantity: 15, delta: -5 },
    { productId: "french-rose", oldQuantity: 10, newQuantity: 18, delta: 8 },
    { productId: "crystal-musk", oldQuantity: 5, newQuantity: 0, delta: -5 },
    { productId: "new-product", oldQuantity: 0, newQuantity: 12, delta: 12 },
  ]);
});

test("unchanged invoice lines are excluded from the edit log and stock delta", () => {
  assert.deepEqual(
    buildPurchaseQuantityChanges(
      [{ productId: "p1", quantity: 7 }, { productId: "p2", quantity: 3 }],
      [{ productId: "p1", quantity: 7 }, { productId: "p2", quantity: 3 }]
    ),
    []
  );
});

test("legacy duplicate lines are aggregated before comparing with the new invoice", () => {
  assert.deepEqual(
    buildPurchaseQuantityChanges(
      [{ productId: "p1", quantity: 4 }, { productId: "p1", quantity: 6 }],
      [{ productId: "p1", quantity: 8 }]
    ),
    [{ productId: "p1", oldQuantity: 10, newQuantity: 8, delta: -2 }]
  );
});

test("invalid existing or replacement item quantities are rejected", () => {
  assert.throws(() => buildPurchaseQuantityChanges(
    [{ productId: "p1", quantity: -1 }],
    [{ productId: "p1", quantity: 2 }]
  ));
  assert.throws(() => buildPurchaseQuantityChanges(
    [{ productId: "p1", quantity: 1 }],
    [{ productId: "p1", quantity: 0 }]
  ));
});


test("product IDs cannot contain Firestore path separators", () => {
  assert.throws(() => buildPurchaseQuantityChanges(
    [{ productId: "invalid/id", quantity: 2 }],
    [{ productId: "valid-id", quantity: 2 }]
  ));
});
