import test from "node:test";
import assert from "node:assert/strict";
import { translations as arabicRuntime } from "../i18n/ar.js";
import { translations as englishRuntime } from "../i18n/en.js";
import { translations as aggregate } from "../i18n.js";

const historyKeys = [
  "actual", "actualCash", "actualTotal", "bonusesOnly", "branch", "branchDailyTargets",
  "cash", "cashActualShort", "cashDifference", "cashOver", "cashSales", "clearSearch",
  "closingDetails", "closings", "createdAt", "dailyActivitySummary", "dailyActivitySummaryHint",
  "difference", "downloadPdf", "exchangeCount", "exchangeDifference", "expected", "expectedCash",
  "expensesOnly", "hasRevisions", "hideDetails", "highestCash", "highestDiff", "historyLoadError",
  "historyTitle", "instapay", "invoiceCount", "latest", "loansOnly", "matchedCount", "mixedCount",
  "noActiveClosing", "noData", "notesTitle", "overallStatus", "paymentReconciliation",
  "paymentReconciliationHint", "previousAttempt", "records", "refundsOnly", "reopened", "reopenedAttempt",
  "reopenedBy", "results", "reviewClosings", "revisionHistory", "revisionHistoryHint", "salesTotal",
  "search", "searchFilters", "searchFiltersHint", "shortages", "showDetails", "user", "visa",
  "statusMatched", "statusMixed", "statusOver", "statusShort", "shortageOrSurplus", "closeDetails",
];

const locales = [
  ["Arabic runtime", arabicRuntime.ar],
  ["English runtime", englishRuntime.en],
  ["Arabic aggregate", aggregate.ar],
  ["English aggregate", aggregate.en],
];

test("daily closing history labels exist in Arabic, English, and aggregate dictionaries", () => {
  for (const [localeName, dictionary] of locales) {
    for (const key of historyKeys) {
      assert.equal(
        typeof dictionary.dailyClosing?.[key],
        "string",
        `${localeName} is missing dailyClosing.${key}`
      );
      assert.ok(
        dictionary.dailyClosing[key].trim().length > 0,
        `${localeName} has an empty dailyClosing.${key}`
      );
    }
  }
});

test("daily closing status labels do not fall back to the untranslated placeholder", () => {
  for (const [localeName, dictionary] of locales) {
    for (const key of ["statusMatched", "statusOver", "statusShort", "statusMixed"]) {
      assert.notEqual(dictionary.dailyClosing[key], "نص غير مترجم", `${localeName} has an untranslated ${key}`);
      assert.notEqual(dictionary.dailyClosing[key], "Untranslated text", `${localeName} has an untranslated ${key}`);
    }
  }
});
