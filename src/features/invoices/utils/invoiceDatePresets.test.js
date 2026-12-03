import test from "node:test";
import assert from "node:assert/strict";
import { getInvoiceDatePresetRanges } from "./invoiceDatePresets.js";

test("invoice quick ranges follow the Cairo business date", () => {
  const ranges = getInvoiceDatePresetRanges(new Date("2026-12-02T12:00:00+02:00"));
  assert.deepEqual(ranges, [
    { key: "today", fromDate: "2026-12-02", toDate: "2026-12-02" },
    { key: "yesterday", fromDate: "2026-12-01", toDate: "2026-12-01" },
    { key: "last7Days", fromDate: "2026-11-26", toDate: "2026-12-02" },
    { key: "last30Days", fromDate: "2026-11-03", toDate: "2026-12-02" },
    { key: "thisMonth", fromDate: "2026-12-01", toDate: "2026-12-02" },
    { key: "lastMonth", fromDate: "2026-11-01", toDate: "2026-11-30" },
  ]);
});

test("previous month preset handles year boundaries", () => {
  const ranges = getInvoiceDatePresetRanges(new Date("2027-01-02T12:00:00+02:00"));
  assert.deepEqual(ranges.find((range) => range.key === "lastMonth"), {
    key: "lastMonth",
    fromDate: "2026-12-01",
    toDate: "2026-12-31",
  });
});

test("business day rolls over at 03:00 Cairo", () => {
  const beforeBusinessDayRollover = getInvoiceDatePresetRanges(new Date("2026-12-02T02:30:00+02:00"));
  assert.equal(beforeBusinessDayRollover.find((range) => range.key === "today")?.fromDate, "2026-12-01");
  assert.equal(beforeBusinessDayRollover.find((range) => range.key === "yesterday")?.fromDate, "2026-11-30");
});
