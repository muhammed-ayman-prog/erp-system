"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getBusinessDateKeys,
  getCairoBusinessDayBounds,
  buildBranchBusinessDayQueries,
} = require("../utils/dailyClosingQueries");

const Filter = {
  where: (field, op, value) => ({ kind: "where", field, op, value }),
  and: (...filters) => ({ kind: "and", filters }),
  or: (...filters) => ({ kind: "or", filters }),
};
const Timestamp = {
  fromDate: (date) => ({ kind: "timestamp", milliseconds: date.getTime() }),
};

function collectWhereFields(filter, output = []) {
  if (!filter || typeof filter !== "object") return output;
  if (filter.kind === "where") output.push(filter.field);
  else for (const child of filter.filters || []) collectWhereFields(child, output);
  return output;
}

function countDisjunctions(filter) {
  if (filter.kind === "or") return filter.filters.reduce((sum, child) => sum + countDisjunctions(child), 0);
  if (filter.kind === "and") return filter.filters.reduce((product, child) => product * countDisjunctions(child), 1);
  if (filter.op === "in") return filter.value.length;
  return 1;
}

test("business date keys include padded and APS legacy unpadded forms once", () => {
  assert.deepEqual(getBusinessDateKeys("2026-12-06"), ["2026-12-06", "2026-12-6"]);
  assert.deepEqual(getBusinessDateKeys("2026-12-16"), ["2026-12-16"]);
  assert.deepEqual(getBusinessDateKeys("not-a-date"), []);
});

test("Cairo winter business day bounds are exactly 03:00 local", () => {
  const bounds = getCairoBusinessDayBounds("2026-12-06");
  assert.equal(bounds.start.toISOString(), "2026-12-06T01:00:00.000Z");
  assert.equal(bounds.end.toISOString(), "2026-12-07T01:00:00.000Z");
});

test("Cairo summer business day bounds are exactly 03:00 local", () => {
  const bounds = getCairoBusinessDayBounds("2026-08-31");
  assert.equal(bounds.start.toISOString(), "2026-08-31T00:00:00.000Z");
  assert.equal(bounds.end.toISOString(), "2026-09-01T00:00:00.000Z");
});

test("businessDate and each legacy date field are queried independently", () => {
  const calls = [];
  const collectionRef = {
    where(filter) {
      calls.push(filter);
      return { filter };
    },
  };
  const queries = buildBranchBusinessDayQueries({
    collectionRef,
    branchId: "branch-123",
    businessDate: "2026-12-06",
    legacyDateFields: ["saleDate", "refundDate", "createdAt"],
    Filter,
    Timestamp,
  });

  assert.equal(queries.length, 4);
  assert.equal(calls.length, 4);

  const expectedDateFields = ["businessDate", "saleDate", "refundDate", "createdAt"];
  for (let index = 0; index < calls.length; index += 1) {
    const filter = calls[index];
    assert.equal(filter.kind, "and");
    const fields = collectWhereFields(filter);
    assert.ok(fields.includes("branchId"));
    const dateFields = [...new Set(fields.filter((field) => field !== "branchId"))];
    assert.deepEqual(dateFields, [expectedDateFields[index]], "each query must constrain exactly one date field");
  }
});

test("each per-field query stays within the Firestore disjunction limit", () => {
  const calls = [];
  const collectionRef = {
    where(filter) { calls.push(filter); return { filter }; },
  };
  buildBranchBusinessDayQueries({
    collectionRef,
    branchId: "branch-123",
    businessDate: "2026-12-06",
    legacyDateFields: ["saleDate", "createdAt"],
    Filter,
    Timestamp,
  });

  assert.equal(calls.length, 3);
  for (const query of calls) {
    assert.ok(countDisjunctions(query) <= 30);
  }
});

test("duplicate and invalid legacy field names are ignored", () => {
  const calls = [];
  const collectionRef = {
    where(filter) { calls.push(filter); return { filter }; },
  };
  const queries = buildBranchBusinessDayQueries({
    collectionRef,
    branchId: "branch-123",
    businessDate: "2026-12-06",
    legacyDateFields: ["saleDate", "saleDate", "businessDate", "", null],
    Filter,
    Timestamp,
  });
  assert.equal(queries.length, 2);
});

test("invalid dates fail before a Firestore query is built", () => {
  const collectionRef = { where() { throw new Error("should not run"); } };
  assert.throws(() => buildBranchBusinessDayQueries({
    collectionRef,
    branchId: "branch-123",
    businessDate: "bad-date",
    Filter,
    Timestamp,
  }), /valid business date/i);
});
