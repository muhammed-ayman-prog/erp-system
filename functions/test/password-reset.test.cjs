const test = require("node:test");
const assert = require("node:assert/strict");
const {
  MIN_RESET_PASSWORD_LENGTH,
  MAX_RESET_PASSWORD_LENGTH,
  isValidResetPassword,
  generateTemporaryPassword,
} = require("../utils/passwordReset");

test("temporary passwords are generated with cryptographic URL-safe entropy", () => {
  const first = generateTemporaryPassword();
  const second = generateTemporaryPassword();

  assert.equal(first.length, 32);
  assert.match(first, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(first, second);
});

test("password reset accepts only strings between the configured bounds", () => {
  assert.equal(isValidResetPassword("12345678"), true);
  assert.equal(isValidResetPassword("x".repeat(MAX_RESET_PASSWORD_LENGTH)), true);
  assert.equal(isValidResetPassword("x".repeat(MIN_RESET_PASSWORD_LENGTH - 1)), false);
  assert.equal(isValidResetPassword("x".repeat(MAX_RESET_PASSWORD_LENGTH + 1)), false);
  assert.equal(isValidResetPassword(""), false);
  assert.equal(isValidResetPassword("        "), false);
  assert.equal(isValidResetPassword(null), false);
  assert.equal(isValidResetPassword(12345678), false);
});
