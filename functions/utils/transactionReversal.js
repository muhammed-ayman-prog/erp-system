function asFiniteNumber(value, fallback = NaN) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getReturnAmount(record) {
  if (!record || typeof record !== "object") return 0;
  for (const field of ["amount", "refundAmount", "refundedAmount"]) {
    const value = record[field];
    if (value !== undefined && value !== null && value !== "") {
      return asFiniteNumber(value);
    }
  }
  const price = asFiniteNumber(record.price, 0);
  const type = String(record.type || "").trim().toLowerCase();
  const basis = String(record.priceBasis || "").trim().toLowerCase();
  if (basis === "line_total" || type === "refund" || record.isInvoiceCancellation === true) {
    return price;
  }
  return price * asFiniteNumber(record.quantity, 1);
}

/**
 * Returns the inventory delta required to neutralize every existing stock
 * movement linked to one invoice. OUT is negative stock; IN is positive stock.
 */
function calculateStockReversal(movements) {
  const byProduct = new Map();

  for (const movement of movements || []) {
    const productId = String(movement?.productId || "").trim();
    const quantity = asFiniteNumber(movement?.quantity);
    const direction = String(movement?.direction || "").trim().toUpperCase();
    if (!productId || productId.includes("/") || !Number.isFinite(quantity) || quantity <= 0) {
      throw new Error("INVALID_STOCK_MOVEMENT");
    }
    if (direction !== "IN" && direction !== "OUT") {
      throw new Error("INVALID_STOCK_MOVEMENT_DIRECTION");
    }

    const signedQuantity = direction === "IN" ? quantity : -quantity;
    const previous = byProduct.get(productId);
    if (previous) {
      if (
        (previous.unit && movement.unit && previous.unit !== movement.unit) ||
        (previous.productType && movement.productType && previous.productType !== movement.productType)
      ) {
        throw new Error("CONFLICTING_STOCK_MOVEMENT_METADATA");
      }
      previous.netQuantity += signedQuantity;
      previous.movementIds.push(movement.id || movement.stockLogId || null);
      previous.productName = previous.productName || movement.productName || productId;
      previous.unit = previous.unit || movement.unit || "PCS";
      previous.productType = previous.productType || movement.productType || "OTHER";
    } else {
      byProduct.set(productId, {
        productId,
        productName: movement.productName || productId,
        unit: movement.unit || "PCS",
        productType: movement.productType || "OTHER",
        netQuantity: signedQuantity,
        movementIds: [movement.id || movement.stockLogId || null],
      });
    }
  }

  return [...byProduct.values()]
    .map((entry) => ({
      ...entry,
      delta: -entry.netQuantity,
    }))
    .filter((entry) => Math.abs(entry.delta) > 0.000001);
}

/**
 * The reversal feature initially supports a complete sale + refund chain only.
 * A financial equality check alone is insufficient, so quantity counters must
 * also show that every sold product/oil quantity was refunded.
 */
function isFullyRefundedInvoice(invoice, returnRows) {
  if (!invoice || invoice.status !== "completed" || invoice.hasRefund !== true) return false;

  const invoiceTotal = asFiniteNumber(invoice.total);
  const refundedAmount = asFiniteNumber(invoice.refundedAmount ?? invoice.returnedTotal, 0);
  if (!Number.isFinite(invoiceTotal) || invoiceTotal <= 0) return false;
  if (Math.abs(refundedAmount - invoiceTotal) > 0.01) return false;

  const rows = Array.isArray(returnRows) ? returnRows : [];
  if (!rows.length) return false;
  const refundTotal = rows.reduce((sum, row) => {
    const amount = getReturnAmount(row);
    return Number.isFinite(amount) && amount >= 0 ? sum + amount : NaN;
  }, 0);
  if (!Number.isFinite(refundTotal) || Math.abs(refundTotal - invoiceTotal) > 0.01) return false;

  const items = Array.isArray(invoice.items) ? invoice.items : [];
  if (!items.length) return false;
  const totalProducts = items
    .filter((item) => String(item?.containerType || "").trim().toLowerCase() !== "oil")
    .reduce((sum, item) => sum + asFiniteNumber(item?.qty, 1), 0);
  const totalMl = items
    .filter((item) => String(item?.containerType || "").trim().toLowerCase() === "oil")
    .reduce((sum, item) => sum + asFiniteNumber(
      item?.selectedMl ?? (asFiniteNumber(item?.oilQty, 0) * asFiniteNumber(item?.qty, 1)),
      0
    ), 0);

  if (totalProducts > 0 && asFiniteNumber(invoice.refundedQty, 0) + 0.000001 < totalProducts) return false;
  if (totalMl > 0 && asFiniteNumber(invoice.refundedMl, 0) + 0.000001 < totalMl) return false;
  return true;
}

module.exports = {
  getReturnAmount,
  calculateStockReversal,
  isFullyRefundedInvoice,
};
