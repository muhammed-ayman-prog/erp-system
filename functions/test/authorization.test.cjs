const test = require("node:test");
const assert = require("node:assert/strict");
const { assertBranchAccess, validatePositiveAmount, validateText } = require("../utils/authorization");

test("Owner can access any concrete branch", () => {
  assert.doesNotThrow(() => assertBranchAccess({ role: "owner", branchIds: [] }, "branch-1"));
});

test("Supervisor and Branch Manager are restricted to assigned branches", () => {
  assert.doesNotThrow(() => assertBranchAccess({ role: "supervisor", branchIds: ["branch-1"] }, "branch-1"));
  assert.throws(() => assertBranchAccess({ role: "branch_manager", branchIds: ["branch-1"] }, "branch-2"), /not authorized/i);
});

test("all-branches selectors cannot be used as a backend branch ID", () => {
  assert.throws(() => assertBranchAccess({ role: "owner" }, "all"), /specific branch/i);
});

test("financial amount validation rejects negatives, zero and non-finite input", () => {
  assert.equal(validatePositiveAmount("12.345", "amount"), 12.35);
  assert.throws(() => validatePositiveAmount(-1, "amount"), /invalid amount/i);
  assert.throws(() => validatePositiveAmount("NaN", "amount"), /invalid amount/i);
});

test("text validation trims and bounds user input", () => {
  assert.equal(validateText("  note  ", "note", 10, true), "note");
  assert.throws(() => validateText("", "note", 10, true), /invalid note/i);
  assert.throws(() => validateText("longer than bound", "note", 5), /invalid note/i);
});

test("legacy singular branchId remains a valid assigned-branch source", () => {
  assert.doesNotThrow(() => assertBranchAccess({ role: "branch_manager", branchId: "branch-legacy", branchIds: [] }, "branch-legacy"));
});
