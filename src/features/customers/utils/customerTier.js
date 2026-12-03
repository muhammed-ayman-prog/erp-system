import { getReturnAmount } from "../../../utils/returnAmount.js";

const TIER_PRESENTATION = {
  elite: {
    background: "var(--aps-success-soft)",
    color: "var(--aps-success)",
    border: "var(--aps-success-border)",
  },
  vip: {
    background: "var(--aps-primary-soft)",
    color: "var(--aps-primary)",
    border: "var(--aps-primary-border)",
  },
  loyal: {
    background: "var(--aps-surface-soft)",
    color: "var(--aps-text-secondary)",
    border: "var(--aps-border)",
  },
  new: {
    background: "var(--aps-surface-soft)",
    color: "var(--aps-text-secondary)",
    border: "var(--aps-border)",
  },
};

/**
 * Map a backend-provided tier to its existing visual treatment.
 * Unknown values fail closed to the least-privileged "new" presentation.
 */
export function getCustomerTierPresentation(tierKey) {
  const key = Object.prototype.hasOwnProperty.call(TIER_PRESENTATION, tierKey)
    ? tierKey
    : "new";

  return { key, ...TIER_PRESENTATION[key] };
}

/**
 * Keep customer classification consistent across owner-only directory/profile.
 * These thresholds intentionally match the existing APS business rules.
 */
export function resolveCustomerTier(customer) {
  const spent = Number(customer?.totalSpent) || 0;
  const orders = Number(customer?.ordersCount) || 0;

  let key = "new";
  if (spent >= 50000 && orders >= 25) key = "elite";
  else if (spent >= 15000 && orders >= 10) key = "vip";
  else if (orders >= 5 || spent >= 6000) key = "loyal";

  return getCustomerTierPresentation(key);
}

/** Match the established APS return-value rules used in report analytics. */
export function getCustomerReturnAmount(refund) {
  return getReturnAmount(refund);
}
