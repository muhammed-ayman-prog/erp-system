const test = require("node:test");
const assert = require("node:assert/strict");
const { HttpsError } = require("firebase-functions/v2/https");
const { validateBranch, validateItems } = require("../utils/validators");

function expectInvalidArgument(fn) {
  assert.throws(fn, (error) => error instanceof HttpsError && error.code === "invalid-argument");
}

test("purchase validator accepts finite positive numeric quantities", () => {
  assert.doesNotThrow(() => validateItems([
    { productId: "oil-1", quantity: 25 },
    { productId: "bottle-1", quantity: "2" },
  ]));
});

test("purchase validator rejects NaN, Infinity, zero, negative and blank quantities", () => {
  for (const quantity of ["NaN", "Infinity", Infinity, NaN, 0, "0", -1, "", null, undefined, true, false, {}]) {
    expectInvalidArgument(() => validateItems([{ productId: "oil-1", quantity }]));
  }
});

test("purchase validator rejects invalid IDs, duplicate IDs and oversized batches", () => {
  expectInvalidArgument(() => validateItems([{ productId: "", quantity: 1 }]));
  expectInvalidArgument(() => validateItems([{ productId: "a/b", quantity: 1 }]));
  expectInvalidArgument(() => validateItems([
    { productId: "same", quantity: 1 },
    { productId: "same", quantity: 2 },
  ]));
  expectInvalidArgument(() => validateItems(Array.from({ length: 101 }, (_, i) => ({ productId: `p-${i}`, quantity: 1 }))));
});

test("branch validator requires one concrete branch", () => {
  assert.doesNotThrow(() => validateBranch("branch-1"));
  for (const value of [null, "", " all ", "all", "__all_assigned__", "a/b", 123]) {
    expectInvalidArgument(() => validateBranch(value));
  }
});
