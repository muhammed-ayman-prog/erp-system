import test from "node:test";
import assert from "node:assert/strict";
import { formatInteger, formatPercent, resolveNumberLocale } from "./numberFormat.js";

test("formats integer values with thousands grouping and no decimal places", () => {
  assert.equal(formatInteger(31.00, "en"), "31");
  assert.equal(formatInteger("31.00", "en"), "31");
  assert.equal(formatInteger(1250, "en"), "1,250");
  assert.equal(formatInteger(1250.5, "en"), "1,251");
  assert.equal(formatInteger(1250.4, "en"), "1,250");
  assert.equal(formatInteger(-1250.5, "en"), "-1,251");
  assert.equal(formatInteger(-0.1, "en"), "0");
});

test("supports Arabic and explicit locale identifiers", () => {
  assert.equal(resolveNumberLocale("ar"), "ar-EG");
  assert.equal(resolveNumberLocale("en-GB"), "en-US");
  assert.match(formatInteger(1250, "ar"), /1|١/);
});

test("formats percentages without fractional digits", () => {
  assert.equal(formatPercent(31.56, "en"), "32%");
  assert.equal(formatPercent(null, "en"), "—");
});
