const test = require("node:test");
const assert = require("node:assert/strict");
const {
  digitsOnly,
  normalizeEgyptianPhone,
  normalizeCustomerPhone,
  buildPhoneSearchCandidates,
} = require("../utils/phone");

const LOCAL = "01012345678";

test("normalizes Egyptian local mobile numbers", () => {
  assert.equal(normalizeEgyptianPhone(LOCAL), LOCAL);
  assert.equal(normalizeEgyptianPhone("1012345678"), LOCAL);
});

test("normalizes +20, 20 and 0020 international formats", () => {
  assert.equal(normalizeEgyptianPhone("+201012345678"), LOCAL);
  assert.equal(normalizeEgyptianPhone("201012345678"), LOCAL);
  assert.equal(normalizeEgyptianPhone("00201012345678"), LOCAL);
});

test("normalizes separators and surrounding whitespace", () => {
  assert.equal(normalizeEgyptianPhone("010-1234-5678"), LOCAL);
  assert.equal(normalizeEgyptianPhone("010 1234 5678"), LOCAL);
  assert.equal(normalizeEgyptianPhone("(010) 1234-5678"), LOCAL);
});

test("normalizes Arabic, Persian and full-width numerals", () => {
  assert.equal(digitsOnly("٠١٠١٢٣٤٥٦٧٨"), LOCAL);
  assert.equal(digitsOnly("۰۱۰۱۲۳۴۵۶۷۸"), LOCAL);
  assert.equal(digitsOnly("０１０１２３４５６７８"), LOCAL);
  assert.equal(normalizeEgyptianPhone("٠١٠١٢٣٤٥٦٧٨"), LOCAL);
});

test("accepts the supported Egyptian mobile prefixes only", () => {
  for (const prefix of ["010", "011", "012", "015"]) {
    const number = `${prefix}12345678`;
    assert.equal(normalizeEgyptianPhone(number), number);
  }
  assert.equal(normalizeEgyptianPhone("01912345678"), "");
  assert.equal(normalizeEgyptianPhone("12345"), "");
});

test("keeps unknown phone formats unchanged for existing checkout compatibility", () => {
  assert.equal(normalizeCustomerPhone("+441234567890"), "+441234567890");
  assert.equal(normalizeCustomerPhone("  custom-phone  "), "custom-phone");
});

test("search candidates include canonical and legacy Egyptian representations", () => {
  const candidates = buildPhoneSearchCandidates("+20 10-1234-5678");
  for (const expected of [
    LOCAL,
    "+201012345678",
    "00201012345678",
    "201012345678",
    "1012345678",
    "010-1234-5678",
    "010 1234 5678",
    "٠١٠١٢٣٤٥٦٧٨",
  ]) {
    assert.ok(candidates.includes(expected), `missing candidate ${expected}`);
  }
  assert.ok(candidates.length <= 30, "Firestore in-query candidate limit exceeded");
});

test("search candidates retain raw legacy input and convert Arabic numerals", () => {
  assert.ok(buildPhoneSearchCandidates("010-1234-5678").includes("010-1234-5678"));
  assert.ok(buildPhoneSearchCandidates("٠١٠١٢٣٤٥٦٧٨").includes(LOCAL));
});
