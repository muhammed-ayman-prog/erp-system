"use strict";

const MISMATCH_TYPE = "DAILY_CLOSING_MISMATCH";
const MISMATCH_KIND = "daily_closing";

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function isDailyClosingMismatch(closingData = {}) {
  if (closingData.allPaymentsMatched === false) return true;

  const tenderDifferences = [
    ["difference", "differenceStatus"],
    ["visaDifference", "visaDifferenceStatus"],
    ["instapayDifference", "instapayDifferenceStatus"],
  ];

  return tenderDifferences.some(([amountField, statusField]) => {
    const amount = Number(closingData[amountField]);
    const status = String(closingData[statusField] || "").trim().toLowerCase();
    return (Number.isFinite(amount) && roundMoney(amount) !== 0) || status === "short" || status === "over";
  });
}

function isActiveOwnerProfile(profile = {}) {
  const role = String(profile.role || "").trim().toLowerCase();
  const status = String(profile.status || "active").trim().toLowerCase();
  return role === "owner" && status === "active";
}

function buildDailyClosingMismatchNotification({
  userId,
  closingId,
  closingData,
  createdAt,
}) {
  if (!userId || !closingId || !isDailyClosingMismatch(closingData)) {
    throw new TypeError("A recipient, closing ID, and mismatched closing are required");
  }

  const branchName = String(closingData.branchName || "").trim() || "Unknown branch";
  const branchId = String(closingData.branchId || "").trim();
  const businessDate = String(closingData.businessDate || "").trim();

  return {
    userId,
    kind: MISMATCH_KIND,
    type: MISMATCH_TYPE,
    titleAr: "تقفيل يومية غير مطابق",
    titleEn: "Daily closing mismatch",
    messageAr: `فرع ${branchName} أقفل يومية غير مطابقة.`,
    messageEn: `${branchName} closed a daily closing that does not match.`,
    branchId,
    branchName,
    businessDate,
    closingId,
    status: "active",
    read: false,
    createdAt,
  };
}

module.exports = {
  MISMATCH_TYPE,
  MISMATCH_KIND,
  isDailyClosingMismatch,
  isActiveOwnerProfile,
  buildDailyClosingMismatchNotification,
};
