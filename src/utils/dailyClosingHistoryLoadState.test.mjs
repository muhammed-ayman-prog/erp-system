import test from "node:test";
import assert from "node:assert/strict";
import { deriveDailyClosingHistoryLoadState } from "./dailyClosingHistoryLoadState.mjs";

test("no branch selected does not load or show an error", () => {
  assert.deepEqual(
    deriveDailyClosingHistoryLoadState("", 0, { branchId: "", requestKey: -1, status: "idle" }),
    { loading: false, loadError: false }
  );
});

test("a newly selected branch is loading until its subscription responds", () => {
  assert.deepEqual(
    deriveDailyClosingHistoryLoadState("rehab", 0, { branchId: "city-stars", requestKey: 0, status: "loaded" }),
    { loading: true, loadError: false }
  );
});

test("the current loaded branch is neither loading nor in error", () => {
  assert.deepEqual(
    deriveDailyClosingHistoryLoadState("rehab", 0, { branchId: "rehab", requestKey: 0, status: "loaded" }),
    { loading: false, loadError: false }
  );
});

test("an error is shown only for the current branch and request", () => {
  assert.deepEqual(
    deriveDailyClosingHistoryLoadState("rehab", 0, { branchId: "rehab", requestKey: 0, status: "error" }),
    { loading: false, loadError: true }
  );
});

test("a retry starts loading without resetting state inside an effect", () => {
  assert.deepEqual(
    deriveDailyClosingHistoryLoadState("rehab", 1, { branchId: "rehab", requestKey: 0, status: "error" }),
    { loading: true, loadError: false }
  );
});

test("a previous branch error is ignored after switching branches", () => {
  assert.deepEqual(
    deriveDailyClosingHistoryLoadState("el-obour", 0, { branchId: "rehab", requestKey: 0, status: "error" }),
    { loading: true, loadError: false }
  );
});
