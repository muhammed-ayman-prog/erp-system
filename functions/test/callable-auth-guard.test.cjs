const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const functionsDir = path.resolve(__dirname, "..");
const read = (relativePath) =>
  fs.readFileSync(path.join(functionsDir, relativePath), "utf8");

test("sales callable entry points use the shared protected role guard", () => {
  const source = read("sales.js");

  assert.match(source, /requireRoles,\s*assertBranchAccess/);
  assert.equal((source.match(/await requireRoles\(request,/g) || []).length, 4);
  assert.doesNotMatch(source, /getCurrentUser|requireCaller|requireActiveUser/);
});

test("all transfer callable entry points use the shared protected role guard", () => {
  const source = read("transfers.js");

  assert.match(source, /requireRoles/);
  assert.equal((source.match(/requireRoles\(request,/g) || []).length, 4);
  assert.doesNotMatch(source, /getCurrentUser|requireAuth|requireActiveUser/);
});

test("pending email completion rechecks account and session gates", () => {
  const source = read("index.js");
  const start = source.indexOf("exports.completePendingUserEmailChange = onCall");
  const end = source.indexOf("exports.resetUserPassword = onCall", start);

  assert.notEqual(start, -1);
  assert.notEqual(end, -1);

  const handler = source.slice(start, end);
  assert.match(handler, /requireActiveCaller\(request\)/);
  assert.match(handler, /assertPasswordChangeAllowed\(profile\)/);
  assert.match(handler, /assertPasswordResetSessionFresh\(request,\s*profile\)/);
  assert.match(handler, /profile\.status !== "active"/);
});
