'use strict';

const MAX_ITEM_DISCOUNT = 50;

function asNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function roundMoney(value) {
  return Math.round((asNumber(value) + Number.EPSILON) * 100) / 100;
}

function getItemDiscountQuantity(item) {
  const isOil = String(item?.containerType || item?.container || '').toLowerCase().trim() === 'oil';
  // Raw-oil cart rows represent one selected line/bottle, even though its stock
  // quantity is measured in millilitres. Other products use their piece count.
  return isOil ? 1 : Math.max(1, asNumber(item?.qty, 1));
}

function getItemDiscountablePrice(item) {
  const isOil = String(item?.containerType || item?.container || '').toLowerCase().trim() === 'oil';
  if (isOil) {
    const selectedMl = asNumber(item?.selectedMl ?? item?.oilQty);
    const oilLinePrice = roundMoney(asNumber(item?.pricePerMl) * selectedMl);
    return oilLinePrice > 0 ? oilLinePrice : roundMoney(asNumber(item?.price ?? item?.unitPrice));
  }
  return roundMoney(asNumber(item?.price ?? item?.unitPrice));
}

/**
 * Validates and totals per-piece discounts from the canonical, server-priced cart.
 * Throws a stable error code so the callable can convert it to HttpsError.
 */
function calculateItemDiscountTotal(items, { maxPerUnit = MAX_ITEM_DISCOUNT } = {}) {
  if (!Array.isArray(items)) {
    const error = new Error('Invalid cart for item discounts');
    error.code = 'INVALID_CART';
    throw error;
  }

  let total = 0;
  for (const item of items) {
    const unitDiscount = roundMoney(asNumber(item?.unitDiscount));
    if (!Number.isFinite(unitDiscount) || unitDiscount < 0) {
      const error = new Error('Item discount must be zero or greater');
      error.code = 'INVALID_ITEM_DISCOUNT';
      throw error;
    }
    if (unitDiscount > maxPerUnit + 0.001) {
      const error = new Error(`Item discount cannot exceed EGP ${maxPerUnit} per piece`);
      error.code = 'ITEM_DISCOUNT_LIMIT_EXCEEDED';
      throw error;
    }

    const unitPrice = getItemDiscountablePrice(item);
    if (unitDiscount > unitPrice + 0.001) {
      const error = new Error('Item discount cannot exceed the item price');
      error.code = 'ITEM_DISCOUNT_EXCEEDS_PRICE';
      throw error;
    }

    total += unitDiscount * getItemDiscountQuantity(item);
  }
  return roundMoney(total);
}

function canApplyInvoiceDiscount(role, invoiceDiscount) {
  return asNumber(invoiceDiscount) <= 0 || String(role || '').trim().toLowerCase() === 'owner';
}

function calculateInvoiceTotal(subtotal, itemDiscountTotal, invoiceDiscount) {
  const gross = roundMoney(subtotal);
  const lineDiscounts = roundMoney(itemDiscountTotal);
  const invoiceLevelDiscount = roundMoney(invoiceDiscount);
  const remainingBeforeInvoiceDiscount = roundMoney(gross - lineDiscounts);

  if (gross < 0 || lineDiscounts < 0 || invoiceLevelDiscount < 0 || lineDiscounts > gross + 0.001) {
    const error = new Error('Invalid invoice discount values');
    error.code = 'INVALID_INVOICE_DISCOUNT';
    throw error;
  }
  if (invoiceLevelDiscount > remainingBeforeInvoiceDiscount + 0.001) {
    const error = new Error('Invoice discount cannot make the total negative');
    error.code = 'INVOICE_DISCOUNT_EXCEEDS_REMAINING';
    throw error;
  }

  return roundMoney(Math.max(0, remainingBeforeInvoiceDiscount - invoiceLevelDiscount));
}



function getRefundLineItemDiscount(item, refundQuantity) {
  const unitDiscount = Math.max(0, roundMoney(asNumber(item?.unitDiscount)));
  if (unitDiscount === 0) return 0;

  const isOil = String(item?.containerType || item?.container || '').toLowerCase().trim() === 'oil';
  if (isOil) {
    const originalMl = asNumber(item?.selectedMl ?? (asNumber(item?.oilQty) * asNumber(item?.qty, 1)));
    return originalMl > 0
      ? roundMoney(unitDiscount * Math.min(1, Math.max(0, asNumber(refundQuantity) / originalMl)))
      : 0;
  }
  return roundMoney(unitDiscount * Math.max(0, asNumber(refundQuantity)));
}

/**
 * Converts selected gross refund lines into net amounts after each line's own
 * per-piece discount and the proportional owner-only invoice discount.
 * Input lines must include grossAmount, refundQty, and originalItem.
 */
function calculateRefundLineBreakdown(lines, {
  invoiceSubtotal,
  itemDiscountTotal,
  invoiceDiscount,
}) {
  const normalizedLines = (Array.isArray(lines) ? lines : []).map((line) => {
    const grossAmount = roundMoney(Math.max(0, asNumber(line?.grossAmount)));
    const itemDiscountShare = Math.min(
      grossAmount,
      getRefundLineItemDiscount(line?.originalItem, line?.refundQty)
    );
    return {
      ...line,
      grossAmount,
      itemDiscountShare: roundMoney(itemDiscountShare),
      netBeforeInvoiceDiscount: roundMoney(Math.max(0, grossAmount - itemDiscountShare)),
    };
  });

  const baseRefundTotal = roundMoney(normalizedLines.reduce(
    (sum, line) => sum + line.netBeforeInvoiceDiscount,
    0
  ));
  const netBeforeInvoiceDiscount = Math.max(
    0,
    roundMoney(asNumber(invoiceSubtotal) - asNumber(itemDiscountTotal))
  );
  const safeInvoiceDiscount = Math.min(
    netBeforeInvoiceDiscount,
    Math.max(0, roundMoney(invoiceDiscount))
  );
  const invoiceDiscountShareTotal = netBeforeInvoiceDiscount > 0
    ? roundMoney(safeInvoiceDiscount * (baseRefundTotal / netBeforeInvoiceDiscount))
    : 0;
  const proportionalRefundAmount = roundMoney(Math.max(0, baseRefundTotal - invoiceDiscountShareTotal));

  let allocatedInvoiceDiscount = 0;
  let allocatedRefund = 0;
  const result = normalizedLines.map((line, index) => {
    const invoiceDiscountShare = index === normalizedLines.length - 1
      ? roundMoney(invoiceDiscountShareTotal - allocatedInvoiceDiscount)
      : roundMoney(baseRefundTotal > 0
        ? invoiceDiscountShareTotal * (line.netBeforeInvoiceDiscount / baseRefundTotal)
        : 0);
    allocatedInvoiceDiscount = roundMoney(allocatedInvoiceDiscount + invoiceDiscountShare);

    const amount = index === normalizedLines.length - 1
      ? roundMoney(proportionalRefundAmount - allocatedRefund)
      : roundMoney(Math.max(0, line.netBeforeInvoiceDiscount - invoiceDiscountShare));
    allocatedRefund = roundMoney(allocatedRefund + amount);

    return {
      ...line,
      invoiceDiscountShare,
      amount: Math.max(0, amount),
    };
  });

  return {
    lines: result,
    grossRefundAmount: roundMoney(normalizedLines.reduce((sum, line) => sum + line.grossAmount, 0)),
    itemDiscountShareTotal: roundMoney(normalizedLines.reduce((sum, line) => sum + line.itemDiscountShare, 0)),
    invoiceDiscountShareTotal,
    proportionalRefundAmount,
  };
}

module.exports = {
  MAX_ITEM_DISCOUNT,
  calculateItemDiscountTotal,
  calculateInvoiceTotal,
  canApplyInvoiceDiscount,
  getRefundLineItemDiscount,
  calculateRefundLineBreakdown,
};
