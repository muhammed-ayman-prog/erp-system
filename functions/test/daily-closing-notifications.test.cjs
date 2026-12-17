"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  MISMATCH_TYPE,
  MISMATCH_KIND,
  isDailyClosingMismatch,
  isActiveOwnerProfile,
  buildDailyClosingMismatchNotification,
} = require("../utils/dailyClosingNotifications");

const matched = {
  branchId: "branch-1",
  branchName: "El Rehab",
  businessDate: "2026-12-17",
  allPaymentsMatched: true,
  difference: 0,
  visaDifference: 0,
  instapayDifference: 0,
};

test("matched daily closings do not create mismatch notifications", () => {
  assert.equal(isDailyClosingMismatch(matched), false);
});

test("any payment-channel difference triggers a notification even when other channels offset it", () => {
  assert.equal(isDailyClosingMismatch({
    ...matched,
    allPaymentsMatched: false,
    difference: -100,
    visaDifference: 100,
    instapayDifference: 0,
  }), true);
});

test("legacy closing status fields identify a mismatch when a numeric difference is absent", () => {
  assert.equal(isDailyClosingMismatch({
    differenceStatus: "matched",
    visaDifferenceStatus: "short",
    instapayDifferenceStatus: "matched",
  }), true);
});

test("only active owner profiles receive owner notifications", () => {
  assert.equal(isActiveOwnerProfile({ role: "owner", status: "active" }), true);
  assert.equal(isActiveOwnerProfile({ role: "owner" }), true);
  assert.equal(isActiveOwnerProfile({ role: "supervisor", status: "active" }), false);
  assert.equal(isActiveOwnerProfile({ role: "owner", status: "disabled" }), false);
});

test("owner notification is short, bilingual, and carries branch/date navigation fields", () => {
  const notification = buildDailyClosingMismatchNotification({
    userId: "owner-1",
    closingId: "closing-1",
    closingData: {
      ...matched,
      allPaymentsMatched: false,
      difference: -50,
    },
    createdAt: "server-time",
  });

  assert.equal(notification.userId, "owner-1");
  assert.equal(notification.kind, MISMATCH_KIND);
  assert.equal(notification.type, MISMATCH_TYPE);
  assert.equal(notification.titleAr, "تقفيل يومية غير مطابق");
  assert.equal(notification.messageAr, "فرع El Rehab أقفل يومية غير مطابقة.");
  assert.equal(notification.messageEn, "El Rehab closed a daily closing that does not match.");
  assert.equal(notification.branchId, "branch-1");
  assert.equal(notification.businessDate, "2026-12-17");
  assert.equal(notification.closingId, "closing-1");
  assert.equal(notification.status, "active");
  assert.equal(notification.read, false);
  assert.equal(notification.createdAt, "server-time");
});

test("notification builder rejects matched closing data", () => {
  assert.throws(() => buildDailyClosingMismatchNotification({
    userId: "owner-1",
    closingId: "closing-1",
    closingData: matched,
    createdAt: "server-time",
  }), /mismatched closing/);
});
