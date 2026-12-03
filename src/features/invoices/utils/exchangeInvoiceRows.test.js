import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExchangeRecordsForDisplay,
  buildExchangeReplacementRows,
} from "./exchangeInvoiceRows.js";
import { getCurrentInvoiceChainValue, getInvoiceTableDisplayTotal } from "./invoiceChainValue.js";

test("replacement sale documents supply the exchange link when the exchange listener has not loaded it", () => {
  const original = { id: "source-1", total: 1000, refundedAmount: 400 };
  const replacement = {
    id: "replacement-1",
    invoiceNumber: "APS-REPL-0001",
    total: 300,
    saleType: "EXCHANGE_REPLACEMENT",
    exchangeParentInvoiceId: "source-1",
    exchangeRootInvoiceId: "source-1",
    businessDate: "2026-12-02",
  };

  const links = buildExchangeRecordsForDisplay([], [original, replacement]);
  assert.equal(links.length, 1);
  assert.equal(getCurrentInvoiceChainValue(original, links, { "replacement-1": replacement }), 900);
  assert.equal(
    getInvoiceTableDisplayTotal(
      original,
      links,
      new Map([["source-1", original], ["replacement-1", replacement]]),
      new Set(["source-1", "replacement-1"])
    ),
    900
  );
});

test("canonical exchange and replacement invoice fallback merge into one link", () => {
  const canonical = {
    id: "exchange-1",
    sourceInvoiceId: "source-1",
    replacementInvoiceId: "replacement-1",
    replacementAmount: 300,
    branchId: "branch-1",
  };
  const replacement = {
    id: "replacement-1",
    total: 300,
    saleType: "EXCHANGE_REPLACEMENT",
    exchangeParentInvoiceId: "source-1",
    exchangeRootInvoiceId: "source-1",
  };

  const links = buildExchangeRecordsForDisplay([canonical], [replacement]);
  assert.equal(links.length, 1);
  assert.equal(links[0].id, "exchange-1");
  assert.equal(links[0].replacementAmount, 300);
});

test("every canonical exchange produces a visible replacement invoice row", () => {
  const exchange = {
    id: "exchange-1",
    exchangeId: "exchange-1",
    sourceInvoiceId: "source-1",
    replacementInvoiceId: "replacement-1",
    replacementInvoiceNumber: "APS-REPL-0001",
    replacementAmount: 300,
    branchId: "branch-1",
    businessDate: "2026-12-02",
  };

  const [row] = buildExchangeReplacementRows([exchange], []);
  assert.equal(row.rowType, "exchangeReplacement");
  assert.equal(row.invoiceNumber, "APS-REPL-0001");
  assert.equal(row.total, 300);
  assert.equal(row.paymentMethod, "exchange");
  assert.equal(row._replacementInvoiceMissing, true);
});

test("replacement row uses the actual linked sale document and keeps its item data", () => {
  const exchange = {
    sourceInvoiceId: "source-1",
    replacementInvoiceId: "replacement-1",
    replacementAmount: 300,
  };
  const replacement = {
    id: "replacement-1",
    invoiceNumber: "APS-REPL-0001",
    total: 300,
    items: [{ name: "Ready B", qty: 1 }],
    saleType: "EXCHANGE_REPLACEMENT",
    exchangeParentInvoiceId: "source-1",
  };

  const [row] = buildExchangeReplacementRows([exchange], [replacement]);
  assert.equal(row._replacementInvoiceMissing, false);
  assert.deepEqual(row.items, replacement.items);
  assert.equal(row.total, 300);
});
