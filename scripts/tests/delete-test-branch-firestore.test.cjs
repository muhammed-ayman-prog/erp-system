"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

// Stub firebase-admin imports so these pure matching/scrubbing helpers can be
// tested without connecting to Firebase or requiring installed credentials.
const originalLoad = Module._load;
const deleteSentinel = { __fieldValueDelete: true };
Module._load = function (request, parent, isMain) {
  if (request === "firebase-admin") return { apps: [] };
  if (request === "firebase-admin/firestore") {
    return {
      FieldPath: { documentId: () => "__documentId__" },
      FieldValue: { delete: () => deleteSentinel },
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

const helpers = require("../delete-test-branch-firestore.cjs");
Module._load = originalLoad;

const branch = {
  id: "branch-test-123",
  name: "TEST",
  code: "TEST",
};

function snapshot(collection, id, data, parentPath = collection) {
  return {
    id,
    ref: { parent: { id: collection, path: parentPath } },
    data: () => data,
  };
}

test("normalizes an exact TEST branch token", () => {
  assert.equal(helpers.normalizeToken("  T E S T  "), "test");
  assert.equal(helpers.matchesBranchValue("branch-test-123", branch, "id"), true);
  assert.equal(helpers.matchesBranchValue("TEST", branch, "name"), true);
  assert.equal(helpers.matchesBranchValue("City Stars", branch, "name"), false);
});

test("detects branch-scoped operational documents", () => {
  assert.equal(helpers.isBranchRelatedDocument(snapshot("sales", "sale-1", { branchId: branch.id }), branch), true);
  assert.equal(helpers.isBranchRelatedDocument(snapshot("transfers", "transfer-1", { fromBranch: branch.id, toBranch: "other" }), branch), true);
  assert.equal(helpers.isBranchRelatedDocument(snapshot("notifications", "notification-1", { toBranch: branch.id }), branch), true);
  assert.equal(helpers.isBranchRelatedDocument(snapshot("sales", "branch-test-123_product-1", { quantity: 3 }), branch), false);
  assert.equal(helpers.isBranchRelatedDocument(snapshot("inventory", "branch-test-123_product-1", { quantity: 3 }), branch), true);
  assert.equal(helpers.isBranchRelatedDocument(snapshot("sales", "sale-2", { branchId: "another-branch" }), branch), false);
});

test("detects exact TEST branch document by name even when its document ID is generated", () => {
  assert.equal(helpers.isBranchRelatedDocument(snapshot("branches", "generated-id", { name: "Test", code: "T-01" }), branch), true);
  assert.equal(helpers.isBranchRelatedDocument(snapshot("branches", "another-id", { name: "City Stars", code: "CS1" }), branch), false);
  assert.equal(helpers.isBranchRelatedDocument(snapshot("users", "branch-test-123", { name: "Unrelated child doc" }, "users/some-user/branches"), branch), false);
});

test("scrubs only TEST assignments from a user profile", () => {
  const patch = helpers.buildUserProfilePatch({
    role: "sales",
    branchId: branch.id,
    branchIds: [branch.id, "other-branch"],
    employeeIdsByBranch: {
      [branch.id]: ["employee-test"],
      "other-branch": ["employee-other"],
    },
    employeeAssignments: [
      { branchId: branch.id, employeeId: "employee-test" },
      { branchId: "other-branch", employeeId: "employee-other" },
    ],
    branchName: "TEST",
    name: "Employee",
  }, branch);

  assert.equal(patch.branchId, deleteSentinel);
  assert.deepEqual(patch.branchIds, ["other-branch"]);
  assert.deepEqual(patch.employeeIdsByBranch, { "other-branch": ["employee-other"] });
  assert.deepEqual(patch.employeeAssignments, [{ branchId: "other-branch", employeeId: "employee-other" }]);
  assert.equal(patch.branchName, deleteSentinel);
  assert.equal(patch.name, undefined);
});

test("detects branch references nested in map and object array fields", () => {
  assert.equal(helpers.isBranchRelatedDocument(snapshot("users", "user-nested", {
    access: { branchId: branch.id },
  }), branch), true);
  assert.equal(helpers.isBranchRelatedDocument(snapshot("users", "user-array", {
    branches: [{ id: branch.id, name: "TEST" }],
  }), branch), true);
});

test("scrubs nested TEST references while preserving unrelated profile fields", () => {
  const patch = helpers.buildUserProfilePatch({
    role: "supervisor",
    access: { branchId: branch.id, canView: true },
    branchIds: [branch.id, "other-branch"],
    branches: [{ id: branch.id, name: "TEST" }, { id: "other-branch", name: "Other" }],
    flags: { keep: true },
  }, branch);

  assert.deepEqual(patch.access, { canView: true });
  assert.deepEqual(patch.branchIds, ["other-branch"]);
  assert.deepEqual(patch.branches, [{ id: "other-branch", name: "Other" }]);
  assert.equal(patch.flags, undefined); // Unchanged fields are omitted from update() and remain stored.
  assert.equal(patch.role, undefined);
});
