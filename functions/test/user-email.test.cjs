const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeUserEmail,
  isValidUserEmail,
  isInternalApsEmail,
} = require("../utils/userEmail");

test("normalizes user email by trimming and lowercasing", () => {
  assert.equal(normalizeUserEmail("  Ahmed.Gmail@Example.com "), "ahmed.gmail@example.com");
});

test("validates ordinary deliverable email address shapes", () => {
  assert.equal(isValidUserEmail("employee@gmail.com"), true);
  assert.equal(isValidUserEmail("name+aps@example.co.uk"), true);
  assert.equal(isValidUserEmail("not-an-email"), false);
  assert.equal(isValidUserEmail("bad @example.com"), false);
  assert.equal(isValidUserEmail("name@example"), false);
  assert.equal(isValidUserEmail(`a${"x".repeat(250)}@example.com`), false);
});

test("recognizes internal APS addresses without treating Gmail as internal", () => {
  assert.equal(isInternalApsEmail("ABBAS@APS.COM"), true);
  assert.equal(isInternalApsEmail("employee@gmail.com"), false);
});
