function toFiniteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

/**
 * Keep the POS customer classification aligned with the established APS tiers.
 * The backend computes the tier so POS never receives spending/order metrics.
 */
function resolveCustomerTierKey(customer) {
  const spent = toFiniteNumber(customer?.totalSpent);
  const orders = toFiniteNumber(customer?.ordersCount);

  if (spent >= 50000 && orders >= 25) return "elite";
  if (spent >= 15000 && orders >= 10) return "vip";
  if (orders >= 5 || spent >= 6000) return "loyal";
  return "new";
}

/**
 * Return only data that the POS customer summary is allowed to display.
 * Do not add phone, notes, email, spending, order counts, or purchase history.
 */
function buildPosCustomerSummary(customer) {
  return {
    name: typeof customer?.name === "string" ? customer.name.slice(0, 150) : "",
    tier: resolveCustomerTierKey(customer),
  };
}

module.exports = {
  resolveCustomerTierKey,
  buildPosCustomerSummary,
};
