import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sectionUrl = new URL("./../sections/BonusesSection.jsx", import.meta.url);
const sectionSource = await readFile(sectionUrl, "utf8");

const [arModule, enModule] = await Promise.all([
  import("../../../i18n/ar.js"),
  import("../../../i18n/en.js"),
]);

for (const [locale, dictionary] of [["ar", arModule.translations.ar], ["en", enModule.translations.en]]) {
  test(`${locale} unified bonus history and cancellation labels are translated`, () => {
    const required = [
      "bonusHistoryTitle",
      "bonusType",
      "employeeBonusType",
      "branchBonusType",
      "sharedBranchIncentive",
      "status",
      "activeRecord",
      "cancelledRecord",
      "cancelRecord",
      "confirmCancelExpense",
      "confirmCancelLoan",
      "confirmCancelBonus",
      "confirmCancelBranchDailyBonus",
      "cancellationReasonPrompt",
      "expenseCancelled",
      "loanCancelled",
      "bonusCancelled",
      "branchDailyBonusCancelled",
      "businessDayStatusChecking",
      "closedDayActionsDisabled",
    ];
    for (const key of required) {
      assert.equal(typeof dictionary.expenses[key], "string", `${locale}: missing expenses.${key}`);
      assert.ok(dictionary.expenses[key].trim(), `${locale}: empty expenses.${key}`);
    }
  });
}

test("bonus section renders one combined table and keeps both cancellation handlers wired", () => {
  assert.match(sectionSource, /import UnifiedBonusesTable from "\.\.\/tables\/UnifiedBonusesTable"/);
  assert.doesNotMatch(sectionSource, /import BonusesTable/);
  assert.doesNotMatch(sectionSource, /import BranchDailyTargetsTable/);
  assert.match(sectionSource, /employeeBonuses=\{props\.employeeBonuses\}/);
  assert.match(sectionSource, /branchDailyBonuses=\{props\.branchDailyTargets\}/);
  assert.match(sectionSource, /onDeleteEmployeeBonus=\{props\.handleDeleteBonus\}/);
  assert.match(sectionSource, /onDeleteBranchDailyBonus=\{props\.handleDeleteBranchDailyTarget\}/);
  assert.match(sectionSource, /isRecordDayOpen=\{props\.isRecordDayOpen\}/);
});
