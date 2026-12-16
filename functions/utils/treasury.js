const VALID_TREASURY_ACCOUNTS = new Set(["cash", "visa", "instapay"]);
const VALID_TREASURY_EXPENSE_CATEGORIES = new Set([
  "rent",
  "taxes",
  "electricity",
  "water",
  "internet",
  "maintenance",
  "other",
]);

function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function canonicalTreasuryDate(value) {
  if (typeof value !== "string") throw new TypeError("A valid business date is required");
  const match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) throw new TypeError("Business date must use YYYY-MM-DD");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    !Number.isFinite(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    throw new TypeError("Business date is not a valid calendar date");
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function assertTreasuryAccount(account) {
  if (!VALID_TREASURY_ACCOUNTS.has(account)) {
    throw new TypeError("Unsupported treasury account");
  }
  return account;
}

function buildDailyClosingMovement({ closingId, closingData }) {
  if (!closingId || !closingData || typeof closingData !== "object") {
    throw new TypeError("Daily closing movement requires a source closing");
  }
  const actualCash = roundMoney(closingData.actualCash);
  const actualVisa = roundMoney(closingData.actualVisa);
  const actualInstapay = roundMoney(closingData.actualInstapay);
  if ([actualCash, actualVisa, actualInstapay].some((amount) => !Number.isFinite(amount) || amount < 0)) {
    throw new TypeError("Daily closing actual amounts must be non-negative numbers");
  }
  return {
    sourceType: "daily_closing",
    sourceId: closingId,
    movementType: "daily_closing",
    branchId: closingData.branchId,
    branchName: closingData.branchName || "",
    businessDate: canonicalTreasuryDate(closingData.businessDate),
    sourceBusinessDate: closingData.businessDate,
    description: "Daily closing",
    cashDelta: actualCash,
    visaDelta: actualVisa,
    instapayDelta: actualInstapay,
    amount: roundMoney(actualCash + actualVisa + actualInstapay),
    createdBy: closingData.createdBy || "",
    createdById: closingData.createdById || "",
    createdAt: closingData.createdAt || null,
  };
}

function buildDailyClosingReversal({ originalMovement, closingId, actor, serverTimestamp }) {
  if (!originalMovement || originalMovement.sourceType !== "daily_closing") {
    throw new TypeError("A matching daily closing treasury movement is required");
  }
  return {
    sourceType: "daily_closing_reversal",
    sourceId: closingId,
    originalMovementId: originalMovement.id || null,
    movementType: "daily_closing_reversal",
    branchId: originalMovement.branchId,
    branchName: originalMovement.branchName || "",
    businessDate: originalMovement.businessDate,
    sourceBusinessDate: originalMovement.sourceBusinessDate || originalMovement.businessDate,
    description: "Daily closing reopened",
    cashDelta: -roundMoney(originalMovement.cashDelta),
    visaDelta: -roundMoney(originalMovement.visaDelta),
    instapayDelta: -roundMoney(originalMovement.instapayDelta),
    amount: roundMoney(originalMovement.amount),
    createdBy: actor?.name || actor?.displayName || "Owner",
    createdById: actor?.uid || "",
    createdAt: serverTimestamp,
  };
}

function buildExpenseDeltas(account, amount) {
  assertTreasuryAccount(account);
  const value = roundMoney(amount);
  if (!Number.isFinite(value) || value <= 0) throw new TypeError("Expense amount must be positive");
  return {
    cashDelta: account === "cash" ? -value : 0,
    visaDelta: account === "visa" ? -value : 0,
    instapayDelta: account === "instapay" ? -value : 0,
  };
}

function buildTransferDeltas(fromAccount, toAccount, amount) {
  assertTreasuryAccount(fromAccount);
  assertTreasuryAccount(toAccount);
  if (fromAccount === toAccount) throw new TypeError("Transfer accounts must be different");
  const value = roundMoney(amount);
  if (!Number.isFinite(value) || value <= 0) throw new TypeError("Transfer amount must be positive");
  const deltas = { cashDelta: 0, visaDelta: 0, instapayDelta: 0 };
  deltas[`${fromAccount}Delta`] = -value;
  deltas[`${toAccount}Delta`] = value;
  return deltas;
}

function reverseMovementDeltas(movement) {
  return {
    cashDelta: -roundMoney(movement.cashDelta),
    visaDelta: -roundMoney(movement.visaDelta),
    instapayDelta: -roundMoney(movement.instapayDelta),
  };
}


function treasuryMonthKey(value) {
  return canonicalTreasuryDate(value).slice(0, 7);
}

function mergeTreasuryMonthlySummary(existing, metadata, movementDeltas) {
  const current = existing || {};
  return {
    branchId: metadata.branchId,
    branchName: metadata.branchName || current.branchName || "",
    businessMonth: metadata.businessMonth,
    cashDelta: roundMoney(roundMoney(current.cashDelta) + roundMoney(movementDeltas.cashDelta)),
    visaDelta: roundMoney(roundMoney(current.visaDelta) + roundMoney(movementDeltas.visaDelta)),
    instapayDelta: roundMoney(roundMoney(current.instapayDelta) + roundMoney(movementDeltas.instapayDelta)),
  };
}

function sumMovementDeltas(movements) {
  return (movements || []).reduce((totals, movement) => {
    totals.cash += roundMoney(movement.cashDelta);
    totals.visa += roundMoney(movement.visaDelta);
    totals.instapay += roundMoney(movement.instapayDelta);
    return totals;
  }, { cash: 0, visa: 0, instapay: 0 });
}

module.exports = {
  VALID_TREASURY_ACCOUNTS,
  VALID_TREASURY_EXPENSE_CATEGORIES,
  roundMoney,
  canonicalTreasuryDate,
  assertTreasuryAccount,
  buildDailyClosingMovement,
  buildDailyClosingReversal,
  buildExpenseDeltas,
  buildTransferDeltas,
  reverseMovementDeltas,
  treasuryMonthKey,
  mergeTreasuryMonthlySummary,
  sumMovementDeltas,
};
