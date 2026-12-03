const test = require("node:test");
const assert = require("node:assert/strict");

const {
  resolveCustomerTierKey,
  buildPosCustomerSummary,
} = require("../utils/customerTier");

test("keeps the existing APS tier thresholds and priority", () => {
  assert.equal(resolveCustomerTierKey({ totalSpent: 50000, ordersCount: 25 }), "elite");
  assert.equal(resolveCustomerTierKey({ totalSpent: 15000, ordersCount: 10 }), "vip");
  assert.equal(resolveCustomerTierKey({ totalSpent: 6000, ordersCount: 1 }), "loyal");
  assert.equal(resolveCustomerTierKey({ totalSpent: 0, ordersCount: 5 }), "loyal");
  assert.equal(resolveCustomerTierKey({ totalSpent: 5999, ordersCount: 4 }), "new");
});

test("returns only the display name and tier to POS", () => {
  const summary = buildPosCustomerSummary({
    name: "APS Customer",
    phone: "01000000000",
    email: "customer@example.com",
    notes: "Private note",
    totalSpent: 15000,
    ordersCount: 10,
    totalRefunded: 2500,
    purchaseHistory: [{ invoiceId: "INV-1" }],
  });

  assert.deepEqual(summary, {
    name: "APS Customer",
    tier: "vip",
  });
  assert.deepEqual(Object.keys(summary).sort(), ["name", "tier"]);
});

test("limits the customer display name and safely handles missing data", () => {
  assert.equal(buildPosCustomerSummary({ name: "A".repeat(200) }).name.length, 150);
  assert.deepEqual(buildPosCustomerSummary(null), { name: "", tier: "new" });
});

test("invalid numeric metrics cannot elevate the customer tier", () => {
  assert.equal(
    resolveCustomerTierKey({ totalSpent: "not-a-number", ordersCount: Infinity }),
    "new",
  );
});
