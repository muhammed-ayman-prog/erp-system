const test = require("node:test");
const assert = require("node:assert/strict");

const {
  calculateStockReversal,
  isFullyRefundedInvoice,
} = require("../utils/transactionReversal");

test("stock reversal restores blended oil and container consumed by a sale", () => {
  const result = calculateStockReversal([
    { id: "oil-out", productId: "مضاوي", quantity: 37, direction: "OUT", unit: "ML", productType: "RAW_OIL" },
    { id: "bottle-out", productId: "bottle_100ml", quantity: 1, direction: "OUT", unit: "PCS", productType: "CONTAINER" },
  ]);

  assert.deepEqual(
    result.map(({ productId, delta }) => ({ productId, delta })),
    [
      { productId: "مضاوي", delta: 37 },
      { productId: "bottle_100ml", delta: 1 },
    ]
  );
});

test("stock reversal does not change stock when sale and refund already net to zero", () => {
  const result = calculateStockReversal([
    { productId: "ready-1", quantity: 1, direction: "OUT", unit: "PCS", productType: "READY_PRODUCT" },
    { productId: "ready-1", quantity: 1, direction: "IN", unit: "PCS", productType: "READY_PRODUCT" },
  ]);

  assert.deepEqual(result, []);
});

test("stock reversal rejects malformed movements", () => {
  assert.throws(
    () => calculateStockReversal([{ productId: "oil-1", quantity: 10, direction: "SIDEWAYS" }]),
    /INVALID_STOCK_MOVEMENT_DIRECTION/
  );
});

test("full refund detection requires both full money and full returned quantities", () => {
  const invoice = {
    status: "completed",
    hasRefund: true,
    total: 1250,
    refundedAmount: 1250,
    refundedQty: 1,
    refundedMl: 0,
    items: [{ containerType: "bottle", qty: 1 }],
  };

  assert.equal(isFullyRefundedInvoice(invoice, [{ type: "refund", amount: 1250 }]), true);
  assert.equal(isFullyRefundedInvoice({ ...invoice, refundedQty: 0 }, [{ type: "refund", amount: 1250 }]), false);
  assert.equal(isFullyRefundedInvoice(invoice, [{ type: "refund", amount: 1249 }]), false);
});
