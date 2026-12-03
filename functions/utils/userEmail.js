const normalizeUserEmail = (value) => (
  typeof value === "string" ? value.trim().toLowerCase() : ""
);

const isValidUserEmail = (value) => (
  typeof value === "string" &&
  value.length <= 254 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
);

const isInternalApsEmail = (value) => (
  normalizeUserEmail(value).endsWith("@aps.com")
);

module.exports = {
  normalizeUserEmail,
  isValidUserEmail,
  isInternalApsEmail,
};
