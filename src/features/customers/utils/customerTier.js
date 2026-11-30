/**
 * Keep customer classification consistent across POS, directory and profile.
 * These thresholds intentionally match the existing APS business rules.
 */
export function resolveCustomerTier(customer) {
  const spent = Number(customer?.totalSpent) || 0;
  const orders = Number(customer?.ordersCount) || 0;

  let key = "new";
  if (spent >= 50000 && orders >= 25) key = "elite";
  else if (spent >= 15000 && orders >= 10) key = "vip";
  else if (orders >= 5 || spent >= 6000) key = "loyal";

  const presentation = {
    elite: {
      label: "Elite",
      background: "var(--aps-success-soft)",
      color: "var(--aps-success)",
      border: "var(--aps-success-border)",
    },
    vip: {
      label: "VIP",
      background: "var(--aps-primary-soft)",
      color: "var(--aps-primary)",
      border: "var(--aps-primary-border)",
    },
    loyal: {
      label: "Loyal",
      background: "var(--aps-surface-soft)",
      color: "var(--aps-text-secondary)",
      border: "var(--aps-border)",
    },
    new: {
      label: "New",
      background: "var(--aps-surface-soft)",
      color: "var(--aps-text-secondary)",
      border: "var(--aps-border)",
    },
  };

  return { key, ...presentation[key] };
}

/** Match the established APS return-value rules used in report analytics. */
export function getCustomerReturnAmount(refund) {
  if (refund?.price !== undefined && refund?.price !== null && refund?.price !== "") {
    const price = Math.max(0, Number(refund.price) || 0);
    const isOil = String(refund.container || refund.containerType || "").toLowerCase() === "oil";
    const quantity = Math.max(0, Number(refund.quantity) || 0);
    return price * (isOil ? 1 : quantity);
  }

  return Math.max(0, Number(refund?.refundedAmount ?? 0) || 0);
}
