const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "..", "index.js"), "utf8");
const authorizationSource = fs.readFileSync(path.join(__dirname, "..", "utils", "authorization.js"), "utf8");
const settingsSource = fs.readFileSync(path.join(__dirname, "..", "..", "src", "pages", "Settings.jsx"), "utf8");
const requiredEmailSource = fs.readFileSync(path.join(__dirname, "..", "..", "src", "pages", "RequiredEmailChange.jsx"), "utf8");
const start = source.indexOf("exports.requestUserEmailChange = onCall(");
const end = source.indexOf("// The account holder completes the email change", start);
const handler = source.slice(start, end);

test("email change requests allow self-service and keep cross-account changes owner-only", () => {
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.match(handler, /requireActiveCaller\(request\)/);
  assert.match(handler, /caller\.role !== "owner" && targetUid !== actorUid/);
  assert.match(handler, /permission-denied/);
  assert.match(handler, /branchId: auditBranchId/);
  assert.doesNotMatch(handler, /requireRoles\(request,\s*\["owner"\]\)/);
});


test("self-service email changes require recent authentication on the server", () => {
  assert.match(authorizationSource, /function assertRecentAuthentication\(request, maxAgeSeconds = 300\)/);
  assert.match(authorizationSource, /request\?\.auth\?\.token\?\.auth_time/);
  assert.match(authorizationSource, /now - authTime > maxAgeSeconds/);
  assert.match(handler, /if \(targetUid === actorUid\)\s*\{\s*\/\/ Self-service requests[\s\S]*?assertRecentAuthentication\(request, 300\);\s*\}/);
});

test("Settings reauthenticates before creating the pending email request", () => {
  const reauthIndex = settingsSource.indexOf("await reauthenticateWithCredential(currentUser, credential)");
  const requestIndex = settingsSource.indexOf("await requestUserEmailChangeService({");
  assert.notEqual(reauthIndex, -1);
  assert.notEqual(requestIndex, -1);
  assert.ok(reauthIndex < requestIndex, "password reauthentication must happen before the callable request");
  assert.match(settingsSource, /await currentUser\.getIdToken\(true\)/);
});

test("RequiredEmailChange retries with a password only when Firebase requires recent login", () => {
  assert.match(requiredEmailSource, /auth\/requires-recent-login/);
  assert.match(requiredEmailSource, /setRequiresPassword\(true\)/);
  assert.match(requiredEmailSource, /verifyBeforeUpdateEmail\(currentUser, pendingEmail\)/);
});
