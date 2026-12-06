const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const readProjectFile = (relativePath) => fs.readFileSync(
  path.join(__dirname, "..", "..", relativePath),
  "utf8"
);

test("cancelInvoice remains a guarded stock/sale correction and does not write a synthetic refund", () => {
  const source = readProjectFile("functions/sales.js");
  const start = source.indexOf("exports.cancelInvoice = onCall(");
  const end = source.indexOf("/**\n * Reverses a completed invoice", start);
  assert.notEqual(start, -1, "cancelInvoice callable must exist");
  assert.notEqual(end, -1, "next callable boundary must exist");
  const handler = source.slice(start, end);

  assert.match(handler, /assertBusinessDatesOpenInTransaction/);
  assert.match(handler, /mutationType:\s*"cancelInvoice"/);
  assert.match(handler, /status:\s*"cancelled"/);
  assert.match(handler, /movementType:\s*"INVOICE_CANCEL"/);
  assert.match(handler, /transaction\.update\(entry\.ref,\s*\{\s*quantity:\s*entry\.after/);
  assert.doesNotMatch(handler, /cancellationReturnRows/);
  assert.doesNotMatch(handler, /isInvoiceCancellation\s*:\s*true/);
  assert.doesNotMatch(handler, /refundPaymentMethod\s*:/);
});

test("createDailyClosing does not load or settle invoice cancellation refunds", () => {
  const source = readProjectFile("functions/index.js");
  const start = source.indexOf("exports.createDailyClosing = onCall(");
  const end = source.indexOf("exports.reopenDailyClosing = onCall(", start);
  assert.notEqual(start, -1, "createDailyClosing callable must exist");
  assert.notEqual(end, -1, "reopenDailyClosing boundary must exist");
  const handler = source.slice(start, end);

  assert.match(handler, /filterSalesCancelledOnDate/);
  assert.doesNotMatch(handler, /loadLegacyCancelledSales/);
  assert.doesNotMatch(handler, /legacyCancellationPayments/);
  assert.doesNotMatch(handler, /invoiceCancellationRefunds/);
  assert.doesNotMatch(handler, /cancellationRefundCash/);
});

test("daily closing UI does not show invoice cancellation as a cash reconciliation row", () => {
  const source = readProjectFile("src/pages/DailyClosing.jsx");
  assert.doesNotMatch(source, /استردادات إلغاء الفواتير/);
  assert.doesNotMatch(source, /Invoice Cancellation Refunds/);
  assert.doesNotMatch(source, /cancellationRefundCash/);
});
