const test = require("node:test");
const assert = require("node:assert/strict");
const { getBusinessDateKey, getRecordBusinessDate, normalizeBusinessDateKey, isFutureBusinessDate } = require("../utils/businessDate");

test("Cairo business day changes exactly at 03:00 in winter", () => {
  assert.equal(getBusinessDateKey(new Date("2026-11-30T00:59:59.999Z")), "2026-11-29"); // 02:59:59 Cairo
  assert.equal(getBusinessDateKey(new Date("2026-11-30T01:00:00.000Z")), "2026-11-30"); // 03:00 Cairo
});

test("Cairo business day changes exactly at 03:00 in summer", () => {
  assert.equal(getBusinessDateKey(new Date("2026-08-30T23:59:59.999Z")), "2026-08-30"); // 02:59:59 Cairo on Aug 31
  assert.equal(getBusinessDateKey(new Date("2026-08-31T00:00:00.000Z")), "2026-08-31"); // 03:00 Cairo
});

test("explicit date-only values remain business-date keys", () => {
  assert.equal(getBusinessDateKey("2026-11-30"), "2026-11-30");
});

test("missing timestamps do not become today's business date", () => {
  assert.equal(getBusinessDateKey(undefined), "");
  assert.equal(getRecordBusinessDate({}), "");
});

test("future checks use the current business date", () => {
  assert.equal(isFutureBusinessDate("2026-11-29", new Date("2026-11-30T00:59:59.999Z")), false);
  assert.equal(isFutureBusinessDate("2026-11-30", new Date("2026-11-30T00:59:59.999Z")), true);
  assert.equal(isFutureBusinessDate("2026-11-30", new Date("2026-11-30T01:00:00.000Z")), false);
});

test("legacy backdated invoices prefer saleDate over createdAt", () => {
  const invoice = {
    saleDate: new Date("2026-01-05T12:00:00.000Z"),
    createdAt: new Date("2026-01-07T12:00:00.000Z"),
  };
  assert.equal(getRecordBusinessDate(invoice), "2026-01-05");
});


test("legacy unpadded business date keys normalize consistently", () => {
  assert.equal(normalizeBusinessDateKey("2026-1-5"), "2026-01-05");
  assert.equal(getRecordBusinessDate({ businessDate: "2026-1-5" }), "2026-01-05");
});

test("explicit businessDate takes precedence over legacy timestamps", () => {
  const record = {
    businessDate: "2026-01-05",
    saleDate: new Date("2026-01-06T12:00:00.000Z"),
    createdAt: new Date("2026-01-07T12:00:00.000Z"),
  };
  assert.equal(getRecordBusinessDate(record), "2026-01-05");
});
