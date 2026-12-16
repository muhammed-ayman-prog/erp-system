import test from "node:test";
import assert from "node:assert/strict";
import { formatTreasuryPdfNumber } from "./treasuryPdfNumber.js";

test("keeps positive movement signs before the amount", () => {
  assert.equal(formatTreasuryPdfNumber(75, { signed: true }), "+75");
});

test("keeps negative movement signs before the amount", () => {
  assert.equal(formatTreasuryPdfNumber(-75, { signed: true }), "-75");
});

test("shows zero movement as a dash but keeps zero balances as zero", () => {
  assert.equal(formatTreasuryPdfNumber(0, { signed: true, zeroAsDash: true }), "—");
  assert.equal(formatTreasuryPdfNumber(0), "0");
});

test("keeps decimals and thousands separators", () => {
  assert.equal(formatTreasuryPdfNumber(1250.5, { signed: true }), "+1,250.5");
  assert.equal(formatTreasuryPdfNumber(-1250.5, { signed: true }), "-1,250.5");
});

test("rejects non-finite values safely", () => {
  assert.equal(formatTreasuryPdfNumber(Number.NaN), "—");
  assert.equal(formatTreasuryPdfNumber(Number.POSITIVE_INFINITY), "—");
});
