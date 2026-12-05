function productKind(movement, product) {
  // The product catalogue is authoritative. Legacy sales movements may label a
  // finished perfume as CONTAINER because the cart line describes its packaging.
  const catalogType = String(product?.type || product?.productType || "").toLowerCase().trim();
  if (catalogType === "oil") return "oil";
  if (catalogType === "container") return "container";
  if (["product", "original", "ready", "cream", "مخمريه", "مخمريّة", "مخمرية"].includes(catalogType)) return "ready";

  // Fallback for historic movements whose product catalogue record is incomplete.
  const explicit = String(movement?.productType || "").toUpperCase().trim();
  if (explicit === "RAW_OIL") return "oil";
  if (explicit === "READY_PRODUCT") return "ready";
  if (explicit === "CONTAINER") return "container";
  return "other";
}

function consumptionCategory(product, kind) {
  if (kind === "oil") {
    const base = String(product?.oilCategory || product?.category || "Other").trim() || "Other";
    const tier = String(product?.pricingTier || product?.muskType || "").trim();
    if (/^oriental(?:\b|-)/i.test(base) && tier) return `Oriental ${tier}`;
    return base.replace(/^oriental-/i, "Oriental ");
  }
  return String(product?.subCategory || product?.containerType || "container").trim() || "container";
}

function createConsumptionRow({ branchId, productId, product, kind, branchName = "—", productName = "" }) {
  return {
    key: `${branchId || "unknown"}::${productId}`,
    branchId: branchId || "",
    branchName: branchName || "—",
    productId,
    // Never use the perfume display name attached to a sale when productId is a bottle SKU.
    productName: product?.name || product?.productName || productName || productId,
    category: consumptionCategory(product, kind),
    containerType: kind === "container" ? String(product?.subCategory || product?.containerType || "container") : "",
    unit: kind === "oil" ? "ML" : "PCS",
    salesOut: 0,
    returnedToStock: 0,
    netSalesConsumption: 0,
    wasteOut: 0,
    operationalConsumption: 0,
  };
}

function finalizeConsumptionRow(row) {
  // Only a restock movement for the raw oil SKU offsets oil sold. A returned
  // ready-made perfume is a finished product and is classified as "ready" above.
  row.netSalesConsumption = Math.max(0, row.salesOut - row.returnedToStock);
  row.operationalConsumption = row.netSalesConsumption + row.wasteOut;
  return row;
}

function summarizeRows(rows, keyField, labelField = keyField) {
  const grouped = new Map();
  rows.forEach((row) => {
    const key = String(row[keyField] || "Other");
    if (!grouped.has(key)) {
      grouped.set(key, {
        key,
        name: String(row[labelField] || key),
        category: row.category || "Other",
        unit: row.unit,
        productIds: new Set(),
        branchIds: new Set(),
        salesOut: 0,
        returnedToStock: 0,
        netSalesConsumption: 0,
        wasteOut: 0,
        operationalConsumption: 0,
      });
    }
    const total = grouped.get(key);
    total.productIds.add(row.productId);
    if (row.branchId) total.branchIds.add(row.branchId);
    total.salesOut += row.salesOut;
    total.returnedToStock += row.returnedToStock;
    total.wasteOut += row.wasteOut;
  });

  return [...grouped.values()].map((row) => {
    row.productCount = row.productIds.size;
    row.branchCount = row.branchIds.size;
    delete row.productIds;
    delete row.branchIds;
    row.netSalesConsumption = Math.max(0, row.salesOut - row.returnedToStock);
    row.operationalConsumption = row.netSalesConsumption + row.wasteOut;
    return row;
  }).sort((a, b) => b.operationalConsumption - a.operationalConsumption);
}

function summarizeTotals(rows, unit) {
  const total = {
    unit,
    productCount: new Set(rows.map((row) => row.productId)).size,
    salesOut: 0,
    returnedToStock: 0,
    netSalesConsumption: 0,
    wasteOut: 0,
    operationalConsumption: 0,
  };
  rows.forEach((row) => {
    total.salesOut += row.salesOut;
    total.returnedToStock += row.returnedToStock;
    total.wasteOut += row.wasteOut;
  });
  total.netSalesConsumption = Math.max(0, total.salesOut - total.returnedToStock);
  total.operationalConsumption = total.netSalesConsumption + total.wasteOut;
  return total;
}

/**
 * Reports quantities sold, ordinary raw-oil returns, transaction reversals and waste.
 * Returned ready products / returned_items never become raw-oil returns; a transaction
 * reversal offsets the exact stock movements from the original sale, including bottles.
 * Adjustments and inter-branch transfers are inventory movements, not usage, so
 * they are intentionally not accepted by or shown in this calculation.
 */
export function buildInventoryConsumption({ stock = [], products = [], branches = [] } = {}) {
  const productsById = products instanceof Map
    ? products
    : new Map((products || []).map((product) => [product.id, product]));
  const branchesById = new Map((branches || []).map((branch) => [branch.id, branch]));
  const rows = new Map();

  (stock || []).forEach((movement) => {
    if (movement?.isReversed === true || movement?.excludeFromConsumption === true) return;
    const movementType = String(
      movement?.movementType || movement?.movementSource || movement?.source || movement?.type || ""
    ).toUpperCase();
    const direction = String(movement?.direction || "OUT").toUpperCase();
    const isSale = movementType === "SALE" && direction !== "IN";
    const isWaste = (movementType === "WASTE" || String(movement?.type || "").toLowerCase() === "waste") && direction !== "IN";
    const isRestock = ["REFUND", "INVOICE_CANCEL", "EXCHANGE_RETURN", "TRANSACTION_REVERSAL"].includes(movementType) && direction === "IN";
    const isReversalOut = movementType === "TRANSACTION_REVERSAL" && direction === "OUT";
    if (!isSale && !isWaste && !isRestock && !isReversalOut) return;

    const productId = String(movement?.productId || "");
    if (!productId) return;
    const product = productsById.get(productId) || {};
    const kind = productKind(movement, product);
    if (!['oil', 'container'].includes(kind)) return;

    // Ordinary merchandise refunds only offset raw-oil sales when the returned
    // stock movement is itself a raw-oil SKU. A transaction reversal is different:
    // it neutralizes the exact original stock ledger and must also offset container
    // usage when it restores the container consumed by a mistaken sale.
    if (isRestock && kind !== "oil" && movementType !== "TRANSACTION_REVERSAL") return;

    const quantity = Math.abs(Number(movement?.quantity) || 0);
    if (!quantity) return;
    const branchId = String(movement?.branchId || "");
    const key = `${branchId || "unknown"}::${productId}`;
    if (!rows.has(key)) {
      rows.set(key, createConsumptionRow({
        branchId,
        productId,
        product,
        kind,
        branchName: movement?.branchName || branchesById.get(branchId)?.name || "—",
        productName: movement?.productName,
      }));
    }

    const row = rows.get(key);
    if (isSale) row.salesOut += quantity;
    else if (isWaste) row.wasteOut += quantity;
    else if (isRestock) row.returnedToStock += quantity;
    else if (isReversalOut) row.returnedToStock -= quantity;
  });

  const finalized = [...rows.values()]
    .map(finalizeConsumptionRow)
    .filter((row) => row.salesOut !== 0 || row.returnedToStock !== 0 || row.wasteOut !== 0);
  const oilRows = finalized.filter((row) => row.unit === "ML")
    .sort((a, b) => b.operationalConsumption - a.operationalConsumption);
  const containerRows = finalized.filter((row) => row.unit === "PCS")
    .sort((a, b) => b.operationalConsumption - a.operationalConsumption);

  return {
    oilRows,
    containerRows,
    oilCategoryRows: summarizeRows(oilRows, "category", "category"),
    oilProductRows: summarizeRows(oilRows, "productId", "productName"),
    containerProductRows: summarizeRows(containerRows, "productId", "productName"),
    oilSummary: summarizeTotals(oilRows, "ML"),
    containerSummary: summarizeTotals(containerRows, "PCS"),
  };
}
