const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const salesSource = fs.readFileSync(path.join(__dirname, "..", "sales.js"), "utf8");
const partialRefundStart = salesSource.indexOf("exports.partialRefund = onCall(");
const exchangeStart = salesSource.indexOf("exports.exchangeInvoice = onCall(", partialRefundStart);

 test("partialRefund does not reference exchange-only cart variables", () => {
  assert.notEqual(partialRefundStart, -1, "partialRefund callable must exist");
  assert.notEqual(exchangeStart, -1, "exchangeInvoice callable must follow partialRefund");
  const partialRefundSource = salesSource.slice(partialRefundStart, exchangeStart);
  assert.doesNotMatch(partialRefundSource, /\bcleanedCart\b/);
  assert.doesNotMatch(partialRefundSource, /\breturnedReplacementDocs\b/);
  assert.doesNotMatch(partialRefundSource, /\breplacementReturnRecords\b/);
});

test("partialRefund checks the operation business date, not the original sale date", () => {
  const partialRefundSource = salesSource.slice(partialRefundStart, exchangeStart);
  assert.match(partialRefundSource, /mutationType:\s*"partialRefund"/);
  assert.match(partialRefundSource, /operationBusinessDate:\s*refundBusinessDate/);
});
