import test from "node:test";
import assert from "node:assert/strict";
import { shouldActivateClosingHistoryRow } from "./closingHistoryRowActivation.mjs";

const row = {};
const target = { closest: () => null };

const event = (type, key, targetNode = row, currentTarget = row) => ({
  type,
  key,
  target: targetNode,
  currentTarget,
});

test("opens a row on pointer click", () => {
  assert.equal(shouldActivateClosingHistoryRow(event("click")), true);
});

test("opens a focused row with Enter or Space", () => {
  assert.equal(shouldActivateClosingHistoryRow(event("keydown", "Enter")), true);
  assert.equal(shouldActivateClosingHistoryRow(event("keydown", " ")), true);
});

test("does not open a row for unrelated keyboard keys", () => {
  assert.equal(shouldActivateClosingHistoryRow(event("keydown", "ArrowDown")), false);
});

test("does not activate the row when a nested button or link is used", () => {
  const nestedButton = { closest: (selector) => selector.includes("button") ? {} : null };
  const nestedLink = { closest: (selector) => selector.includes("a") ? {} : null };
  assert.equal(shouldActivateClosingHistoryRow(event("click", undefined, nestedButton)), false);
  assert.equal(shouldActivateClosingHistoryRow(event("keydown", "Enter", nestedLink)), false);
});

test("rejects unsupported event types", () => {
  assert.equal(shouldActivateClosingHistoryRow(event("focus")), false);
});
