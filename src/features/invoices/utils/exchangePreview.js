const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const roundMoney = (value) =>
  Math.round((toNumber(value) + Number.EPSILON) * 100) / 100;

const isOilItem = (item) =>
  String(item?.containerType || item?.container || "").toLowerCase().trim() === "oil";

export function getAlreadyReturnedQuantity(item, itemIndex, returns = [], getKey) {
  return (Array.isArray(returns) ? returns : []).reduce((sum, record) => {
    let matches = false;
    if (item?.saleLineId && record?.sourceLineId) {
      matches = String(record.sourceLineId) === String(item.saleLineId);
    } else if (record?.sourceItemIndex !== undefined && record?.sourceItemIndex !== null) {
      matches = Number(record.sourceItemIndex) === itemIndex;
    } else if (!record?.sourceLineId && typeof getKey === "function") {
      matches = getKey(record) === getKey(item);
    }
    return matches ? sum + Math.max(0, toNumber(record.quantity)) : sum;
  }, 0);
}

export function getInvoiceAvailableReturnLines(invoice, returns = [], getKey) {
  return (Array.isArray(invoice?.items) ? invoice.items : []).map((item, itemIndex) => {
    const isOil = isOilItem(item);
    const soldQuantity = isOil
      ? toNumber(item.selectedMl ?? (toNumber(item.oilQty) * toNumber(item.qty || 1)))
      : toNumber(item.qty);
    const alreadyReturned = getAlreadyReturnedQuantity(item, itemIndex, returns, getKey);
    const availableQuantity = Math.max(0, soldQuantity - alreadyReturned);
    return {
      item,
      itemIndex,
      isOil,
      soldQuantity,
      alreadyReturned,
      availableQuantity,
      selector: item.saleLineId
        ? { lineId: String(item.saleLineId) }
        : { itemIndex },
    };
  });
}

function getInvoiceGrossTotal(invoice) {
  const explicit = [
    invoice?.subtotal,
    invoice?.subTotal,
    invoice?.itemsSubtotal,
    invoice?.totalBeforeDiscount,
    invoice?.grossTotal,
  ]
    .map((value) => Number(value))
    .find((value) => Number.isFinite(value) && value > 0);

  if (explicit !== undefined) return roundMoney(explicit);
  return roundMoney((invoice?.items || []).reduce((sum, item) => {
    const multiplier = isOilItem(item) ? 1 : toNumber(item.qty);
    return sum + toNumber(item.price) * multiplier;
  }, 0));
}

function getInvoiceItemDiscountTotal(invoice) {
  const stored = invoice?.itemDiscountTotal === undefined ? NaN : Number(invoice.itemDiscountTotal);
  if (Number.isFinite(stored) && stored >= 0) return roundMoney(stored);

  return roundMoney((invoice?.items || []).reduce((sum, item) => {
    const quantity = isOilItem(item) ? 1 : Math.max(1, toNumber(item.qty) || 1);
    return sum + Math.max(0, toNumber(item.unitDiscount)) * quantity;
  }, 0));
}

function getInvoiceDiscount(invoice, grossTotal, itemDiscountTotal) {
  if (invoice?.invoiceDiscount !== undefined && invoice?.invoiceDiscount !== null) {
    return roundMoney(Math.min(
      Math.max(0, grossTotal - itemDiscountTotal),
      Math.max(0, toNumber(invoice.invoiceDiscount))
    ));
  }

  const discountType = String(invoice?.discountType || invoice?.discount?.type || "").toLowerCase();
  const isPercentage = discountType.includes("percent") || discountType.includes("نسبة");
  const discountObject = invoice?.discount && typeof invoice.discount === "object"
    ? invoice.discount
    : null;

  const percentage = [
    invoice?.discountPercentage,
    invoice?.discountPercent,
    isPercentage ? invoice?.discountValue : undefined,
    isPercentage ? invoice?.discount : undefined,
    discountObject?.percentage,
    discountObject?.percent,
    isPercentage ? discountObject?.value : undefined,
  ]
    .map((value) => value === undefined ? NaN : Number(value))
    .find((value) => Number.isFinite(value) && value > 0);

  if (percentage !== undefined) {
    return roundMoney(Math.min(grossTotal, grossTotal * percentage / 100));
  }

  const amount = [
    invoice?.discountAmount,
    invoice?.totalDiscount,
    invoice?.discountTotal,
    discountObject?.amount,
    !isPercentage ? discountObject?.value : undefined,
    !isPercentage && (typeof invoice?.discount === "number" || typeof invoice?.discount === "string")
      ? invoice.discount
      : undefined,
    !isPercentage ? invoice?.discountValue : undefined,
  ]
    .map((value) => value === undefined ? NaN : Number(value))
    .find((value) => Number.isFinite(value) && value > 0);

  if (amount !== undefined) return roundMoney(Math.min(grossTotal, amount));

  const storedTotal = [invoice?.total, invoice?.finalTotal, invoice?.netTotal]
    .map((value) => value === undefined ? NaN : Number(value))
    .find((value) => Number.isFinite(value) && value >= 0);

  return storedTotal !== undefined && grossTotal > storedTotal
    ? roundMoney(grossTotal - storedTotal)
    : 0;
}

function getGrossReturnAmount(item, quantity) {
  if (isOilItem(item)) {
    const originalMl = toNumber(item.selectedMl ?? (toNumber(item.oilQty) * toNumber(item.qty)));
    return originalMl > 0
      ? roundMoney((toNumber(item.price) / originalMl) * quantity)
      : roundMoney(toNumber(item.pricePerMl) * quantity);
  }
  return roundMoney(toNumber(item.price) * quantity);
}

function getItemDiscountShare(item, quantity) {
  const unitDiscount = Math.max(0, roundMoney(toNumber(item.unitDiscount)));
  if (isOilItem(item)) {
    const originalMl = toNumber(item.selectedMl ?? (toNumber(item.oilQty) * toNumber(item.qty)));
    return originalMl > 0
      ? roundMoney(unitDiscount * Math.min(1, Math.max(0, quantity / originalMl)))
      : 0;
  }
  return roundMoney(unitDiscount * Math.max(0, quantity));
}

export function calculateExchangeReturnPreview(invoice, selectedQuantities = {}) {
  const selectedLines = (invoice?.items || [])
    .map((item, itemIndex) => ({
      item,
      itemIndex,
      quantity: Math.max(0, toNumber(selectedQuantities[itemIndex])),
    }))
    .filter((line) => line.quantity > 0);

  if (!selectedLines.length) {
    return { grossAmount: 0, itemDiscountShare: 0, invoiceDiscountShare: 0, returnAmount: 0 };
  }

  const grossTotal = getInvoiceGrossTotal(invoice);
  const itemDiscountTotal = getInvoiceItemDiscountTotal(invoice);
  const invoiceDiscount = getInvoiceDiscount(invoice, grossTotal, itemDiscountTotal);
  const storedTotal = [invoice?.total, invoice?.finalTotal, invoice?.netTotal]
    .map((value) => value === undefined ? NaN : Number(value))
    .find((value) => Number.isFinite(value) && value >= 0);
  const calculatedNetTotal = Math.max(0, grossTotal - itemDiscountTotal - invoiceDiscount);
  const invoiceNetTotal = roundMoney(
    storedTotal !== undefined && !(invoiceDiscount > 0 && storedTotal >= grossTotal)
      ? storedTotal
      : calculatedNetTotal
  );

  const grossAmount = roundMoney(selectedLines.reduce(
    (sum, line) => sum + getGrossReturnAmount(line.item, line.quantity),
    0
  ));
  const itemDiscountShare = roundMoney(selectedLines.reduce(
    (sum, line) => sum + Math.min(
      getGrossReturnAmount(line.item, line.quantity),
      getItemDiscountShare(line.item, line.quantity)
    ),
    0
  ));
  const baseRefund = roundMoney(Math.max(0, grossAmount - itemDiscountShare));
  const invoiceNetBeforeInvoiceDiscount = Math.max(0, grossTotal - itemDiscountTotal);
  const safeInvoiceDiscount = Math.min(invoiceNetBeforeInvoiceDiscount, Math.max(0, invoiceDiscount));
  const invoiceDiscountShare = invoiceNetBeforeInvoiceDiscount > 0
    ? roundMoney(safeInvoiceDiscount * (baseRefund / invoiceNetBeforeInvoiceDiscount))
    : 0;
  const proportionalAmount = roundMoney(Math.max(0, baseRefund - invoiceDiscountShare));

  const returnedQtyNow = selectedLines.reduce((sum, line) =>
    sum + (isOilItem(line.item) ? 0 : line.quantity), 0);
  const returnedMlNow = selectedLines.reduce((sum, line) =>
    sum + (isOilItem(line.item) ? line.quantity : 0), 0);
  const totalProducts = (invoice?.items || [])
    .filter((item) => !isOilItem(item))
    .reduce((sum, item) => sum + toNumber(item.qty), 0);
  const totalMl = (invoice?.items || [])
    .filter(isOilItem)
    .reduce((sum, item) => sum + toNumber(item.selectedMl ?? (toNumber(item.oilQty) * toNumber(item.qty))), 0);
  const fullyReturnedAfterThisOperation =
    (totalProducts === 0 || toNumber(invoice?.refundedQty) + returnedQtyNow >= totalProducts) &&
    (totalMl === 0 || toNumber(invoice?.refundedMl) + returnedMlNow >= totalMl);
  const remainingNetAmount = Math.max(0, invoiceNetTotal - toNumber(invoice?.refundedAmount ?? invoice?.returnedTotal));
  const returnAmount = roundMoney(Math.min(
    remainingNetAmount,
    fullyReturnedAfterThisOperation ? remainingNetAmount : proportionalAmount
  ));

  return {
    grossAmount,
    itemDiscountShare,
    invoiceDiscountShare: roundMoney(Math.max(0, grossAmount - itemDiscountShare - returnAmount)),
    returnAmount,
  };
}

export function calculateReplacementTotals(cart = [], invoiceDiscount = 0, isOwner = false) {
  const subtotal = roundMoney(cart.reduce((sum, item) => {
    if (isOilItem(item)) {
      return sum + toNumber(item.pricePerMl) * toNumber(item.selectedMl ?? item.oilQty);
    }
    return sum + toNumber(item.price) * toNumber(item.qty || 1);
  }, 0));
  const itemDiscountTotal = roundMoney(cart.reduce((sum, item) => {
    const isOil = isOilItem(item);
    const quantity = isOil ? 1 : Math.max(1, toNumber(item.qty) || 1);
    const discountableUnitPrice = isOil
      ? toNumber(item.pricePerMl) * toNumber(item.selectedMl ?? item.oilQty)
      : toNumber(item.price ?? item.unitPrice);
    const maxPieceDiscount = Math.min(50, Math.max(0, discountableUnitPrice));
    const appliedPieceDiscount = Math.max(0, Math.min(maxPieceDiscount, toNumber(item.unitDiscount)));
    return sum + appliedPieceDiscount * quantity;
  }, 0));
  const maxInvoiceDiscount = Math.max(0, roundMoney(subtotal - itemDiscountTotal));
  const appliedInvoiceDiscount = isOwner
    ? roundMoney(Math.min(maxInvoiceDiscount, Math.max(0, toNumber(invoiceDiscount))))
    : 0;
  return {
    subtotal,
    itemDiscountTotal,
    invoiceDiscount: appliedInvoiceDiscount,
    total: Math.max(0, roundMoney(subtotal - itemDiscountTotal - appliedInvoiceDiscount)),
    maxInvoiceDiscount,
  };
}
