import test from "node:test";
import assert from "node:assert/strict";
import {
  getCustomerTierPresentation,
  resolveCustomerTier,
} from "./customerTier.js";

test("POS tier presentation accepts the backend tier without metrics", () => {
  assert.equal(getCustomerTierPresentation("elite").key, "elite");
  assert.equal(getCustomerTierPresentation("vip").key, "vip");
  assert.equal(getCustomerTierPresentation("loyal").key, "loyal");
  assert.equal(getCustomerTierPresentation("new").key, "new");
});

test("unknown server tier falls back to the existing new-customer style", () => {
  assert.equal(getCustomerTierPresentation("unexpected").key, "new");
  assert.equal(getCustomerTierPresentation(undefined).key, "new");
});

test("owner customer views keep using the existing thresholds", () => {
  assert.equal(resolveCustomerTier({ totalSpent: 50000, ordersCount: 25 }).key, "elite");
  assert.equal(resolveCustomerTier({ totalSpent: 15000, ordersCount: 10 }).key, "vip");
  assert.equal(resolveCustomerTier({ totalSpent: 6000, ordersCount: 1 }).key, "loyal");
});
