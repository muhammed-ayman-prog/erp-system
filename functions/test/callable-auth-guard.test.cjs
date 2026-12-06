const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const functionsDir = path.resolve(__dirname, "..");
const read = (relativePath) =>
  fs.readFileSync(path.join(functionsDir, relativePath), "utf8");

test("all sales callable entry points use the shared protected role and branch guards", () => {
  const source = read("sales.js");
  const expectedCallables = [
    "createSale",
    "cancelInvoice",
    "reverseSaleRefund",
    "partialRefund",
    "exchangeInvoice",
  ];
  const callableMatches = [
    ...source.matchAll(/exports\.([A-Za-z0-9_]+)\s*=\s*onCall\(/g),
  ];

  assert.match(source, /requireRoles,\s*assertBranchAccess/);
  assert.deepEqual(
    callableMatches.map((match) => match[1]),
    expectedCallables,
    "The sales callable entry points must stay explicitly enumerated"
  );

  callableMatches.forEach((match, index) => {
    const start = match.index;
    const end = callableMatches[index + 1]?.index ?? source.length;
    const handler = source.slice(start, end);

    assert.match(
      handler,
      /await requireRoles\(request,/,
      `${match[1]} must validate the caller's role`
    );
    assert.match(
      handler,
      /assertBranchAccess\(caller,\s*branchId\)/,
      `${match[1]} must validate access to the requested branch`
    );
  });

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
