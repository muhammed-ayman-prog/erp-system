import test from "node:test";
import assert from "node:assert/strict";
import {
  isInvoiceCancellationRecord,
  isCancelledInvoice,
} from "../src/utils/invoiceCancellation.js";

test("recognizes the current invoice cancellation ledger shape", () => {
  assert.equal(isInvoiceCancellationRecord({
    isInvoiceCancellation: true,
    category: "cancellation",
    productId: "INVOICE_CANCELLATION",
  }), true);
});

test("recognizes cancellation ledger rows through stable fallback markers", () => {
  assert.equal(isInvoiceCancellationRecord({ category: "cancellation" }), true);
  assert.equal(isInvoiceCancellationRecord({ productId: "INVOICE_CANCELLATION" }), true);
});

test("does not classify a real merchandise return as an invoice cancellation", () => {
  assert.equal(isInvoiceCancellationRecord({
    type: "refund",
    category: "Original",
    productId: "qa_test_perfume",
    quantity: 1,
    price: 50,
  }), false);
});

test("recognizes cancelled sales statuses", () => {
  assert.equal(isCancelledInvoice({ status: "cancelled" }), true);
  assert.equal(isCancelledInvoice({ status: "canceled" }), true);
  assert.equal(isCancelledInvoice({ status: "completed" }), false);
});
