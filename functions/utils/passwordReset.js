const { randomBytes } = require("node:crypto");

const MIN_RESET_PASSWORD_LENGTH = 8;
const MAX_RESET_PASSWORD_LENGTH = 128;

function isValidResetPassword(password) {
  return typeof password === "string" &&
    password.length >= MIN_RESET_PASSWORD_LENGTH &&
    password.length <= MAX_RESET_PASSWORD_LENGTH &&
    password.trim().length > 0;
}

function generateTemporaryPassword() {
  // 24 random bytes produce a 32-character base64url password.
  return randomBytes(24).toString("base64url");
}

module.exports = {
  MIN_RESET_PASSWORD_LENGTH,
  MAX_RESET_PASSWORD_LENGTH,
  isValidResetPassword,
  generateTemporaryPassword,
};
