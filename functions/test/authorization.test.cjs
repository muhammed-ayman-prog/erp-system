const test = require("node:test");
const assert = require("node:assert/strict");
const {
  assertBranchAccess,
  validatePositiveAmount,
  validateText,
  assertPasswordChangeAllowed,
  assertPasswordResetSessionFresh,
} = require("../utils/authorization");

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


test("users with a required password change are blocked from normal callable operations", () => {
  assert.throws(
    () => assertPasswordChangeAllowed({ passwordChangeRequired: true }),
    /must change your temporary password/i
  );
  assert.doesNotThrow(() => assertPasswordChangeAllowed({ passwordChangeRequired: false }));
  assert.throws(
    () => assertPasswordChangeAllowed({ passwordResetInProgress: true }, { allowPasswordChangeRequired: true }),
    /password reset is still being processed/i
  );
  assert.doesNotThrow(() => assertPasswordChangeAllowed(
    { passwordChangeRequired: true },
    { allowPasswordChangeRequired: true }
  ));
});


test("sessions authenticated before a password reset are rejected by protected callables", () => {
  const caller = { passwordSessionInvalidatedAt: 2000 };
  assert.throws(
    () => assertPasswordResetSessionFresh({ auth: { token: { auth_time: 1999 } } }, caller),
    /password was reset/i
  );
  assert.doesNotThrow(() => assertPasswordResetSessionFresh(
    { auth: { token: { auth_time: 2001 } } },
    caller
  ));
  assert.throws(
    () => assertPasswordResetSessionFresh(
      { auth: { token: { auth_time: 1999 } } },
      caller
    ),
    /password was reset/i
  );
});
