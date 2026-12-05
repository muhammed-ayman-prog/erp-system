import { isActiveFinancialRecord } from "../../expenses/utils/recordStatus.mjs";
import { getReturnAmount } from "../../../utils/returnAmount.js";

import { isInvoiceCancellationRecord } from "../../../utils/invoiceCancellation.js";
import { isExchangeReplacementSale, isExchangeReturnRecord, getExchangeSettlementAmounts, EXCHANGE_PAYMENT_METHODS } from "../../../utils/exchangeRecords.js";
import { buildPaymentMethodsSummary as buildPaymentMethodsByTender } from "./paymentMethodSummary.js";
import { buildInventoryConsumption } from "./inventoryConsumption.js";
import { getBusinessDateKey, normalizeBusinessDateKey, getBusinessHourIndex } from "../../../utils/businessDay.js";
import { calculateAverageInvoice } from "./invoiceMetrics.js";
import { isArchivedProduct } from "../../../utils/pricingVisibility.js";
import { combineBonusRecords, summarizeBonusRecords } from "../../expenses/utils/bonusAnalytics.mjs";


// Kept as a compatibility export for existing report pages; its semantics are now
// the Cairo business date, not the calendar date at midnight.
export function cairoDateKey(value) {
  return normalizeBusinessDateKey(value) || getBusinessDateKey(value);
}

export function recordDateKey(record, fields = ["saleDate", "refundDate", "createdAt"]) {
  const explicit = normalizeBusinessDateKey(record?.businessDate);
  if (explicit) return explicit;

  for (const field of fields) {
    const value = record?.[field];
    if (value === null || value === undefined || value === "") continue;
    const dateOnly = normalizeBusinessDateKey(value);
    if (dateOnly) return dateOnly;
    const key = getBusinessDateKey(value);
    if (key) return key;
  }
  return "";
}

export function dateInRange(record, range, fields) {
  const key = recordDateKey(record, fields);
  return Boolean(key && (!range.from || key >= range.from) && (!range.to || key <= range.to));
}

export function daysInRange(from, to) {
  if (!from || !to) return 1;
  const start = new Date(`${from}T12:00:00Z`);
  const end = new Date(`${to}T12:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 1;
  return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
}

export function getPreviousRange(range) {
  const length = daysInRange(range.from, range.to);
  const previousEnd = new Date(`${range.from}T12:00:00Z`);
  previousEnd.setUTCDate(previousEnd.getUTCDate() - 1);
  const previousStart = new Date(previousEnd);
  previousStart.setUTCDate(previousStart.getUTCDate() - length + 1);
  return {
    from: previousStart.toISOString().slice(0, 10),
    to: previousEnd.toISOString().slice(0, 10),
  };
}

function addMetric(map, key, details) {
  if (!key) return null;
  if (!map.has(key)) {
    map.set(key, {
      key,
      branchId: details.branchId || "",
      branchName: details.branchName || "",
      employeeId: details.employeeId || "",
      employeeName: details.employeeName || "",
      grossSales: 0,
      returnAmount: 0,
      invoiceCount: 0,
      returnCount: 0,
      exchangeNetSales: 0,
    });
  }
  return map.get(key);
}

function isCancelled(sale) {
  return ["cancelled", "canceled", "void", "deleted"].includes(String(sale?.status || "").toLowerCase());
}

function invoiceAmount(sale) {
  return Number(sale?.total ?? sale?.finalTotal ?? sale?.netTotal ?? 0) || 0;
}

function returnAmount(refund) {
  return getReturnAmount(refund);
}

function buildExchangeRows(sales, returns, exchanges = []) {
  const rows = new Map();
  const canonicalIds = new Set();
  const getRow = (exchangeId, record = {}) => {
    if (!exchangeId) return null;
    if (!rows.has(exchangeId)) {
      rows.set(exchangeId, {
        id: exchangeId,
        exchangeId,
        rootInvoiceId: record.exchangeRootInvoiceId || record.rootInvoiceId || "",
        sourceInvoiceId: record.exchangeParentInvoiceId || record.sourceInvoiceId || record.invoiceDocId || "",
        sourceInvoiceNumber: record.sourceInvoiceNumber || record.invoiceId || "",
        replacementInvoiceId: record.replacementInvoiceId || record.id || record.replacementInvoiceDocId || "",
        replacementInvoiceNumber: record.replacementInvoiceNumber || record.invoiceNumber || "",
        branchId: record.branchId || "",
        branchName: record.branchName || "—",
        employeeId: record.employeeId || "",
        employeeName: record.employeeName || record.performedByName || "—",
        businessDate: record.businessDate || "",
        createdAt: record.createdAt || record.refundDate || null,
        returnCredit: 0,
        replacementValue: 0,
        cashIn: 0,
        cashOut: 0,
        settlementMethod: "cash",
        cashInByMethod: { cash: 0, visa: 0, instapay: 0 },
        cashOutByMethod: { cash: 0, visa: 0, instapay: 0 },
        returnItemCount: 0,
      });
    }
    return rows.get(exchangeId);
  };

  // The exchange document is the canonical atomic financial record. Prefer it
  // over its linked sales/returns rows so filtering or a delayed linked snapshot
  // cannot turn a 600/450 exchange into a -450 result.
  (exchanges || []).forEach((exchange) => {
    const exchangeId = String(exchange.exchangeId || exchange.id || "").trim();
    if (!exchangeId) return;
    const row = getRow(exchangeId, exchange);
    canonicalIds.add(exchangeId);
    row.rootInvoiceId = exchange.rootInvoiceId || row.rootInvoiceId;
    row.sourceInvoiceId = exchange.sourceInvoiceId || row.sourceInvoiceId;
    row.sourceInvoiceNumber = exchange.sourceInvoiceNumber || row.sourceInvoiceNumber;
    row.replacementInvoiceId = exchange.replacementInvoiceId || row.replacementInvoiceId;
    row.replacementInvoiceNumber = exchange.replacementInvoiceNumber || row.replacementInvoiceNumber;
    row.branchId = exchange.branchId || row.branchId;
    row.branchName = exchange.branchName || row.branchName;
    row.employeeId = exchange.employeeId || row.employeeId;
    row.employeeName = exchange.employeeName || exchange.performedByName || row.employeeName;
    row.businessDate = exchange.businessDate || row.businessDate;
    row.createdAt = exchange.createdAt || row.createdAt;
    row.returnCredit = Math.max(0, Number(exchange.returnAmount ?? exchange.returnCredit ?? 0) || 0);
    row.replacementValue = Math.max(0, Number(exchange.replacementAmount ?? exchange.replacementValue ?? 0) || 0);
    row.returnItemCount = Array.isArray(exchange.returnedItems) ? exchange.returnedItems.length : 0;
    const settlement = getExchangeSettlementAmounts(exchange);
    row.settlementMethod = settlement.method;
    row.cashIn = settlement.cashIn;
    row.cashOut = settlement.cashOut;
    row.cashInByMethod = { ...settlement.cashInByMethod };
    row.cashOutByMethod = { ...settlement.cashOutByMethod };
  });

  // Backward compatibility: derive legacy exchanges only when the canonical
  // exchange document is not present for that exchange ID.
  (sales || []).filter(isExchangeReplacementSale).forEach((sale) => {
    const exchangeId = String(sale.exchangeId || "").trim();
    if (!exchangeId || canonicalIds.has(exchangeId)) return;
    const row = getRow(exchangeId, sale);
    row.replacementInvoiceId = sale.id || row.replacementInvoiceId;
    row.replacementInvoiceNumber = sale.invoiceNumber || row.replacementInvoiceNumber;
    row.replacementValue += invoiceAmount(sale);
    row.businessDate = sale.businessDate || row.businessDate;
    row.createdAt = sale.createdAt || row.createdAt;
    row.employeeId = sale.employeeId || row.employeeId;
    row.employeeName = sale.employeeName || row.employeeName;
    const settlement = getExchangeSettlementAmounts(sale);
    row.settlementMethod = settlement.method;
    row.cashIn += settlement.cashIn;
    row.cashOut += settlement.cashOut;
    for (const method of EXCHANGE_PAYMENT_METHODS) {
      row.cashInByMethod[method] += settlement.cashInByMethod[method];
      row.cashOutByMethod[method] += settlement.cashOutByMethod[method];
    }
  });

  (returns || []).filter(isExchangeReturnRecord).forEach((refund) => {
    const exchangeId = String(refund.exchangeId || refund.returnId || "").trim();
    if (!exchangeId || canonicalIds.has(exchangeId)) return;
    const row = getRow(exchangeId, refund);
    row.returnCredit += returnAmount(refund);
    row.returnItemCount += 1;
    row.sourceInvoiceId = refund.invoiceDocId || row.sourceInvoiceId;
    row.sourceInvoiceNumber = refund.invoiceId || row.sourceInvoiceNumber;
    row.branchId = refund.branchId || row.branchId;
    row.branchName = refund.branchName || row.branchName;
    row.employeeId = refund.employeeId || row.employeeId;
    row.employeeName = refund.employeeName || row.employeeName;
    row.businessDate = row.businessDate || refund.businessDate || "";
    row.createdAt = row.createdAt || refund.refundDate || refund.createdAt || null;
  });

  return [...rows.values()].map((row) => ({
    ...row,
    netAmount: row.replacementValue - row.returnCredit,
    cashNet: row.cashIn - row.cashOut,
  }));
}

function addExchangeMetric(branchMap, employeeMap, exchange) {
  const amount = Number(exchange.netAmount || 0);
  if (exchange.branchId) {
    const branch = addMetric(branchMap, exchange.branchId, {
      branchId: exchange.branchId,
      branchName: exchange.branchName || "—",
    });
    branch.exchangeNetSales += amount;
  }
  if (exchange.employeeId) {
    const employee = addMetric(employeeMap, String(exchange.employeeId), {
      employeeId: String(exchange.employeeId),
      employeeName: exchange.employeeName || "—",
      branchId: exchange.branchId,
      branchName: exchange.branchName || "—",
    });
    employee.exchangeNetSales += amount;
  }
}

function targetForPeriod(docs, branchId, range, employeeId = "") {
  const start = new Date(`${range.from}T12:00:00Z`);
  const end = new Date(`${range.to}T12:00:00Z`);
  let total = 0;
  docs.forEach((doc) => {
    if (doc.branchId !== branchId || (employeeId && doc.employeeId !== employeeId)) return;
    if (!/^\d{4}-\d{2}$/.test(String(doc.month || ""))) return;
    const [year, month] = doc.month.split("-").map(Number);
    const monthStart = new Date(Date.UTC(year, month - 1, 1, 12));
    const monthEnd = new Date(Date.UTC(year, month, 0, 12));
    const overlapStart = monthStart > start ? monthStart : start;
    const overlapEnd = monthEnd < end ? monthEnd : end;
    if (overlapEnd < overlapStart) return;
    const selectedDays = Math.floor((overlapEnd - overlapStart) / 86400000) + 1;
    const fullMonthDays = monthEnd.getUTCDate();
    const amount = Number(doc.amount ?? doc.branchTarget?.amount ?? 0) || 0;
    total += amount * (selectedDays / fullMonthDays);
  });
  return total;
}

function growth(current, previous) {
  if (previous > 0) return ((current - previous) / previous) * 100;
  return current > 0 ? null : 0;
}

function addBranchSales(map, sale, amount, count = 1) {
  const id = sale.branchId || "unknown";
  const row = addMetric(map, id, { branchId: id, branchName: sale.branchName || "—" });
  row.grossSales += amount;
  row.invoiceCount += count;
  return row;
}

function addEmployeeSales(map, sale, amount, count = 1) {
  const employeeId = sale.employeeId || sale.items?.find((item) => item?.employeeId)?.employeeId;
  const employeeName = sale.employeeName || sale.items?.find((item) => item?.employeeName)?.employeeName || "—";
  if (!employeeId) return null;
  const row = addMetric(map, String(employeeId), {
    employeeId: String(employeeId),
    employeeName,
    branchId: sale.branchId,
    branchName: sale.branchName,
  });
  row.grossSales += amount;
  row.invoiceCount += count;
  row.branches = row.branches || new Set();
  if (sale.branchName) row.branches.add(sale.branchName);
  return row;
}

function movementDateIsInRange(movement, range, salesById) {
  if (movement?.businessDate) return dateInRange(movement, range, ["businessDate"]);
  const movementType = String(movement?.movementType || movement?.movementSource || movement?.source || "").toUpperCase();
  // Legacy sale movements did not store businessDate. Reuse the invoice's business date
  // so backdated invoices remain in the correct reporting period.
  if (movementType === "SALE" && movement?.invoiceDocId) {
    const invoice = salesById?.get(movement.invoiceDocId);
    if (invoice?.businessDate) return dateInRange(invoice, range, ["businessDate"]);
  }
  // Refunds and cancellations belong to the day the reversal happened, not the original sale day.
  return dateInRange(movement, range, ["createdAt"]);
}

function productKind(movement, product) {
  // The products collection is the canonical source of product classification.
  // Some legacy sale movements mark a perfume line as CONTAINER because its
  // cart metadata describes packaging; the product catalogue must win.
  const catalogType = String(product?.type || product?.productType || "").toLowerCase().trim();
  if (catalogType === "oil") return "oil";
  if (catalogType === "container") return "container";
  if (["product", "original", "ready", "cream", "مخمريه", "مخمريّة", "مخمرية"].includes(catalogType)) return "ready";

  // Fall back to movement metadata only when the catalogue has no recognized type.
  const explicit = String(movement?.productType || "").toUpperCase().trim();
  if (explicit === "RAW_OIL") return "oil";
  if (explicit === "READY_PRODUCT") return "ready";
  if (explicit === "CONTAINER") return "container";
  return "other";
}

export function aggregateUsage(stock, productsById, range, kind, salesById) {
  const usage = new Map();
  stock.forEach((movement) => {
    if (movement?.isReversed === true || movement?.excludeFromConsumption === true) return;
    if (!movementDateIsInRange(movement, range, salesById)) return;
    const movementType = String(movement?.movementType || movement?.movementSource || movement?.source || "").toUpperCase();
    const direction = String(movement?.direction || "OUT").toUpperCase();
    const isOutboundSale = (movementType === "SALE" || movementType === "TRANSACTION_REVERSAL") && direction !== "IN";
    const isInboundReversal = ["REFUND", "INVOICE_CANCEL", "EXCHANGE_RETURN", "TRANSACTION_REVERSAL"].includes(movementType) && direction === "IN";
    if (!isOutboundSale && !isInboundReversal) return;
    const product = productsById.get(movement.productId) || {};
    if (productKind(movement, product) !== kind) return;
    // Ready-made perfume returns are finished SKUs, not empty-container returns.
    // This legacy usage model therefore never nets inbound reversals against containers.
    if (isInboundReversal && kind === "container" && !["INVOICE_CANCEL", "TRANSACTION_REVERSAL"].includes(movementType)) return;
    const quantity = Math.max(0, Number(movement.quantity || 0) || 0);
    if (!quantity) return;
    const productId = String(movement.productId || "unknown");
    const key = `${movement.branchId || "unknown"}::${productId}`;
    if (!usage.has(key)) {
      usage.set(key, {
        key,
        branchId: movement.branchId || "",
        branchName: movement.branchName || "—",
        productId,
        // A sale movement can carry the fragrance label although productId
        // points to a bottle SKU. Prefer the catalogue name for accurate grouping.
        productName: product.name || product.productName || movement.productName || productId,
        quantity: 0,
        outQuantity: 0,
        returnedQuantity: 0,
        unit: kind === "oil" ? "ML" : "PCS",
      });
    }
    const usageRow = usage.get(key);
    if (isOutboundSale) {
      usageRow.outQuantity += quantity;
      usageRow.quantity += quantity;
    } else {
      usageRow.returnedQuantity += quantity;
      usageRow.quantity -= quantity;
    }
  });
  return [...usage.values()].sort((a, b) => b.quantity - a.quantity);
}

function monthIntersects(range, monthKey) {
  return monthKey >= range.from.slice(0, 7) && monthKey <= range.to.slice(0, 7);
}

export function buildPaymentMethodsSummary(sales = [], returns = [], exchanges = []) {
  return buildPaymentMethodsByTender(sales, returns, exchanges, returnAmount);
}

export function buildReportsModel(data, range) {
  const branches = data.branches || [];
  const productsById = new Map((data.products || []).map((product) => [product.id, product]));
  const previousRange = getPreviousRange(range);
  const allSales = data.sales || [];
  const allReturns = data.returns || [];
  const allExchanges = data.exchanges || [];
  const currentSales = allSales.filter((sale) => !isCancelled(sale) && !isExchangeReplacementSale(sale) && dateInRange(sale, range, ["businessDate", "saleDate", "createdAt"]));
  const previousSales = allSales.filter((sale) => !isCancelled(sale) && !isExchangeReplacementSale(sale) && dateInRange(sale, previousRange, ["businessDate", "saleDate", "createdAt"]));
  const currentReturns = allReturns
    .filter((row) => row?.status !== "reversed" && row?.isReversed !== true)
    .filter((row) => !isInvoiceCancellationRecord(row) && !isExchangeReturnRecord(row))
    .filter((row) => !row.status || row.status !== "sold")
    .filter((row) => dateInRange(row, range, ["refundDate", "createdAt"]));
  const previousReturns = allReturns
    .filter((row) => row?.status !== "reversed" && row?.isReversed !== true)
    .filter((row) => !isInvoiceCancellationRecord(row) && !isExchangeReturnRecord(row))
    .filter((row) => !row.status || row.status !== "sold")
    .filter((row) => dateInRange(row, previousRange, ["refundDate", "createdAt"]));
  const allExchangeRows = buildExchangeRows(allSales, allReturns, allExchanges);
  const currentExchangeRows = allExchangeRows.filter((row) => dateInRange(row, range, ["businessDate", "createdAt"]));
  const previousExchangeRows = allExchangeRows.filter((row) => dateInRange(row, previousRange, ["businessDate", "createdAt"]));

  const branchCurrent = new Map();
  const branchPrevious = new Map();
  const employeeCurrent = new Map();
  const employeePrevious = new Map();
  const salesById = new Map(allSales.map((sale) => [sale.id, sale]));

  currentSales.forEach((sale) => {
    addBranchSales(branchCurrent, sale, invoiceAmount(sale));
    addEmployeeSales(employeeCurrent, sale, invoiceAmount(sale));
  });
  previousSales.forEach((sale) => {
    addBranchSales(branchPrevious, sale, invoiceAmount(sale));
    addEmployeeSales(employeePrevious, sale, invoiceAmount(sale));
  });

  currentReturns.forEach((refund) => {
    const original = salesById.get(refund.invoiceDocId) || {};
    const amount = returnAmount(refund);
    const branchId = refund.branchId || original.branchId;
    if (branchId) {
      const branch = addMetric(branchCurrent, branchId, { branchId, branchName: refund.branchName || original.branchName || "—" });
      branch.returnAmount += amount;
      branch.returnCount += 1;
    }
    const employeeId = refund.employeeId || original.employeeId;
    if (employeeId) {
      const employee = addMetric(employeeCurrent, String(employeeId), {
        employeeId: String(employeeId),
        employeeName: refund.employeeName || original.employeeName || "—",
        branchId,
        branchName: refund.branchName || original.branchName,
      });
      employee.returnAmount += amount;
      employee.returnCount += 1;
    }
  });
  previousReturns.forEach((refund) => {
    const original = salesById.get(refund.invoiceDocId) || {};
    const amount = returnAmount(refund);
    const branchId = refund.branchId || original.branchId;
    if (branchId) {
      const branch = addMetric(branchPrevious, branchId, { branchId, branchName: refund.branchName || original.branchName || "—" });
      branch.returnAmount += amount;
      branch.returnCount += 1;
    }
    const employeeId = refund.employeeId || original.employeeId;
    if (employeeId) {
      const employee = addMetric(employeePrevious, String(employeeId), {
        employeeId: String(employeeId),
        employeeName: refund.employeeName || original.employeeName || "—",
        branchId,
        branchName: refund.branchName || original.branchName,
      });
      employee.returnAmount += amount;
      employee.returnCount += 1;
    }
  });

  currentExchangeRows.forEach((exchange) => addExchangeMetric(branchCurrent, employeeCurrent, exchange));
  previousExchangeRows.forEach((exchange) => addExchangeMetric(branchPrevious, employeePrevious, exchange));

  const targetMonths = (data.monthlyTargets || []).filter((doc) => monthIntersects(range, String(doc.month || "")));
  const employeeTargetMonths = (data.monthlyEmployeeTargets || []).filter((doc) => monthIntersects(range, String(doc.month || "")));
  const expenseRows = (data.expenses || []).filter((row) => isActiveFinancialRecord(row) && dateInRange(row, range, ["businessDate", "createdAt"]));
  const loanRows = (data.loans || []).filter((row) => isActiveFinancialRecord(row) && dateInRange(row, range, ["businessDate", "createdAt"]));
  const bonusRows = (data.bonuses || []).filter((row) => isActiveFinancialRecord(row) && dateInRange(row, range, ["businessDate", "createdAt"]));
  const branchDailyBonusRows = (data.branchDailyTargets || []).filter((row) => isActiveFinancialRecord(row) && dateInRange(row, range, ["businessDate", "createdAt"]));
  const bonusSummary = summarizeBonusRecords(bonusRows, branchDailyBonusRows);
  const combinedBonusRows = combineBonusRecords(bonusRows, branchDailyBonusRows);
  const purchaseRows = (data.purchases || []).filter((row) => row.undone !== true && dateInRange(row, range, ["businessDate", "createdAt"]));
  const adjustmentRows = (data.adjustments || []).filter((row) => dateInRange(row, range, ["businessDate", "createdAt"]));
  const closingRows = (data.dailyClosings || []).filter((row) => dateInRange(row, range, ["businessDate", "date", "createdAt"]));
  const currentStockRows = data.stock || [];
  const currentMovements = currentStockRows.filter((row) => movementDateIsInRange(row, range, salesById));
  const transferRows = (data.transfers || []).filter((row) => row.reversed !== true && dateInRange(row, range, ["businessDate", "transferDate", "createdAt"]));
  const inventoryConsumption = buildInventoryConsumption({
    stock: currentMovements,
    products: data.products || [],
    branches,
  });

  const branchesById = new Map(branches.map((branch) => [branch.id, branch]));
  const branchRows = branches.map((branch) => {
    const current = branchCurrent.get(branch.id) || {};
    const previous = branchPrevious.get(branch.id) || {};
    const grossSales = Number(current.grossSales || 0);
    const returnsAmount = Number(current.returnAmount || 0);
    const exchangeNetSales = Number(current.exchangeNetSales || 0);
    const netSales = grossSales - returnsAmount + exchangeNetSales;
    const invoices = Number(current.invoiceCount || 0);
    const previousNet = Number(previous.grossSales || 0) - Number(previous.returnAmount || 0) + Number(previous.exchangeNetSales || 0);
    const targetAmount = targetForPeriod(targetMonths.map((doc) => ({ ...doc, amount: doc.branchTarget?.amount })), branch.id, range);
    const expenses = expenseRows.filter((row) => row.branchId === branch.id).reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
    return {
      id: branch.id,
      branchId: branch.id,
      name: branch.name || current.branchName || "—",
      grossSales,
      returnAmount: returnsAmount,
      exchangeNetSales,
      netSales,
      expenseAmount: expenses,
      invoiceCount: invoices,
      averageInvoice: calculateAverageInvoice(grossSales, invoices),
      targetAmount,
      achievement: targetAmount > 0 ? (netSales / targetAmount) * 100 : null,
      previousNetSales: previousNet,
      growth: growth(netSales, previousNet),
      previousInvoiceCount: Number(previous.invoiceCount || 0),
      invoiceGrowth: growth(invoices, Number(previous.invoiceCount || 0)),
      previousAverageInvoice: calculateAverageInvoice(previous.grossSales, previous.invoiceCount),
      averageInvoiceGrowth: growth(
        calculateAverageInvoice(grossSales, invoices),
        calculateAverageInvoice(previous.grossSales, previous.invoiceCount)
      ),
    };
  }).sort((a, b) => (b.achievement ?? -1) - (a.achievement ?? -1) || b.netSales - a.netSales);

  const employeeIds = new Set([
    ...employeeCurrent.keys(),
    ...employeePrevious.keys(),
    ...employeeTargetMonths.map((target) => String(target.employeeId || "")).filter(Boolean),
  ]);
  const employeeRows = [...employeeIds].map((employeeId) => {
    const current = employeeCurrent.get(employeeId) || {};
    const previous = employeePrevious.get(employeeId) || {};
    const targetDocs = employeeTargetMonths.filter((target) => String(target.employeeId || "") === employeeId);
    const targetAmount = targetDocs.reduce((sum, target) => sum + targetForPeriod([target], target.branchId, range, employeeId), 0);
    const grossSales = Number(current.grossSales || 0);
    const returnsAmount = Number(current.returnAmount || 0);
    const exchangeNetSales = Number(current.exchangeNetSales || 0);
    const netSales = grossSales - returnsAmount + exchangeNetSales;
    const invoiceCount = Number(current.invoiceCount || 0);
    const targetNames = targetDocs.map((target) => target.employeeName).filter(Boolean);
    return {
      id: employeeId,
      employeeId,
      employeeName: current.employeeName || targetNames[0] || previous.employeeName || "—",
      branchName: current.branchName || targetDocs[0]?.branchName || previous.branchName || "—",
      grossSales,
      returnAmount: returnsAmount,
      exchangeNetSales,
      netSales,
      invoiceCount,
      averageInvoice: calculateAverageInvoice(grossSales, invoiceCount),
      targetAmount,
      achievement: targetAmount > 0 ? (netSales / targetAmount) * 100 : null,
      previousNetSales: Number(previous.grossSales || 0) - Number(previous.returnAmount || 0) + Number(previous.exchangeNetSales || 0),
      growth: growth(netSales, Number(previous.grossSales || 0) - Number(previous.returnAmount || 0) + Number(previous.exchangeNetSales || 0)),
      previousInvoiceCount: Number(previous.invoiceCount || 0),
      invoiceGrowth: growth(invoiceCount, Number(previous.invoiceCount || 0)),
      previousAverageInvoice: calculateAverageInvoice(previous.grossSales, previous.invoiceCount),
      averageInvoiceGrowth: growth(
        calculateAverageInvoice(grossSales, invoiceCount),
        calculateAverageInvoice(previous.grossSales, previous.invoiceCount)
      ),
      branches: [...new Set([
        ...(current.branches || new Set()),
        ...(previous.branches || new Set()),
        ...targetDocs.map((target) => target.branchName).filter(Boolean),
      ])].join("، ") || current.branchName || previous.branchName || "—",
    };
  }).sort((a, b) => b.netSales - a.netSales);

  const totalGrossSales = currentSales.reduce((sum, sale) => sum + invoiceAmount(sale), 0);
  const totalReturns = currentReturns.reduce((sum, refund) => sum + returnAmount(refund), 0);
  const exchangeReturnCredit = currentExchangeRows.reduce((sum, row) => sum + row.returnCredit, 0);
  const exchangeReplacementValue = currentExchangeRows.reduce((sum, row) => sum + row.replacementValue, 0);
  const exchangeNetSales = currentExchangeRows.reduce((sum, row) => sum + row.netAmount, 0);
  const exchangeCashIn = currentExchangeRows.reduce((sum, row) => sum + row.cashIn, 0);
  const exchangeCashOut = currentExchangeRows.reduce((sum, row) => sum + row.cashOut, 0);
  const exchangeCashInByMethod = { cash: 0, visa: 0, instapay: 0 };
  const exchangeCashOutByMethod = { cash: 0, visa: 0, instapay: 0 };
  currentExchangeRows.forEach((exchange) => {
    for (const method of EXCHANGE_PAYMENT_METHODS) {
      exchangeCashInByMethod[method] += Number(exchange.cashInByMethod?.[method] || 0);
      exchangeCashOutByMethod[method] += Number(exchange.cashOutByMethod?.[method] || 0);
    }
  });
  const paymentSummary = buildPaymentMethodsSummary(currentSales, currentReturns, currentExchangeRows);
  const totalExpenses = expenseRows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const totalInvoices = currentSales.length;
  const netSales = totalGrossSales - totalReturns + exchangeNetSales;

  const dailyMap = new Map();
  currentSales.forEach((sale) => {
    const date = recordDateKey(sale, ["businessDate", "saleDate", "createdAt"]);
    if (!date) return;
    const row = dailyMap.get(date) || { date, grossSales: 0, returns: 0, exchangeNetSales: 0, netSales: 0, invoices: 0 };
    row.grossSales += invoiceAmount(sale);
    row.invoices += 1;
    dailyMap.set(date, row);
  });
  currentReturns.forEach((refund) => {
    const date = recordDateKey(refund, ["refundDate", "businessDate", "createdAt"]);
    if (!date) return;
    const row = dailyMap.get(date) || { date, grossSales: 0, returns: 0, exchangeNetSales: 0, netSales: 0, invoices: 0 };
    row.returns += returnAmount(refund);
    dailyMap.set(date, row);
  });
  currentExchangeRows.forEach((exchange) => {
    const date = recordDateKey(exchange, ["businessDate", "createdAt"]);
    if (!date) return;
    const row = dailyMap.get(date) || { date, grossSales: 0, returns: 0, exchangeNetSales: 0, netSales: 0, invoices: 0 };
    row.exchangeNetSales += exchange.netAmount;
    dailyMap.set(date, row);
  });
  const dailyRows = [...dailyMap.values()].map((row) => ({ ...row, netSales: row.grossSales - row.returns + row.exchangeNetSales }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const hourlyMap = new Map();
  const branchHourlyMap = new Map();
  currentSales.forEach((sale) => {
    const hour = getBusinessHourIndex(sale.createdAt);
    if (hour === null) return;

    // Business-day timeline starts at 03:00 and ends at 02:59 the next day.
    // Keep `hour` as the chronological business-hour index for chart ordering,
    // while `clockHour`/`label` preserve the actual Cairo wall-clock time.
    const clockHour = (hour + 3) % 24;
    const label = `${String(clockHour).padStart(2, "0")}:00`;
    const row = hourlyMap.get(hour) || { hour, clockHour, label, invoices: 0, sales: 0 };
    row.invoices += 1;
    row.sales += invoiceAmount(sale);
    hourlyMap.set(hour, row);

    const branchId = String(sale.branchId || "unknown");
    const branchHourKey = `${branchId}::${hour}`;
    const branchRow = branchHourlyMap.get(branchHourKey) || {
      branchId,
      branchName: sale.branchName || branchesById.get(branchId)?.name || "—",
      hour,
      clockHour,
      label,
      invoices: 0,
      sales: 0,
    };
    branchRow.invoices += 1;
    branchRow.sales += invoiceAmount(sale);
    branchHourlyMap.set(branchHourKey, branchRow);
  });
  const hourlyRows = Array.from({ length: 24 }, (_, hour) => {
    const clockHour = (hour + 3) % 24;
    return hourlyMap.get(hour) || {
      hour,
      clockHour,
      label: `${String(clockHour).padStart(2, "0")}:00`,
      invoices: 0,
      sales: 0,
    };
  });
  const activeHours = hourlyRows.filter((row) => row.invoices > 0);
  const peakHour = activeHours.slice().sort((a, b) => b.sales - a.sales)[0] || null;
  const quietHour = activeHours.slice().sort((a, b) => a.sales - b.sales)[0] || null;
  const branchHourlyRows = branches.map((branch) => {
    const rows = [...branchHourlyMap.values()].filter((row) => row.branchId === branch.id && row.invoices > 0);
    const peak = rows.slice().sort((a, b) => b.sales - a.sales)[0] || null;
    const quiet = rows.slice().sort((a, b) => a.sales - b.sales)[0] || null;
    return {
      branchId: branch.id,
      branchName: branch.name || peak?.branchName || "—",
      peakHour: peak?.label || "—",
      peakSales: peak?.sales || 0,
      quietHour: quiet?.label || "—",
      quietSales: quiet?.sales || 0,
      invoiceCount: rows.reduce((sum, row) => sum + row.invoices, 0),
    };
  });

  const oilUsage = aggregateUsage(currentStockRows, productsById, range, "oil", salesById);
  const containerUsage = aggregateUsage(currentStockRows, productsById, range, "container", salesById);
  const readyUsage = aggregateUsage(currentStockRows, productsById, range, "ready", salesById);
  const oilUsageByProduct = new Map();
  oilUsage.forEach((row) => oilUsageByProduct.set(row.productId, (oilUsageByProduct.get(row.productId) || 0) + row.quantity));
  const oilProductMap = new Map((data.products || [])
    .filter((product) => String(product.type || product.productType || "").toLowerCase() === "oil" && !isArchivedProduct(product))
    .map((product) => [product.id, product]));
  oilUsage.forEach((row) => {
    if (!oilProductMap.has(row.productId)) {
      oilProductMap.set(row.productId, { id: row.productId, name: row.productName, category: "—", type: "oil" });
    }
  });
  const oilTopRows = [...oilProductMap.values()].map((product) => ({
    productId: product.id,
    name: product.name || product.productName || product.id,
    category: product.category || product.oilCategory || "—",
    quantity: oilUsageByProduct.get(product.id) || 0,
    unit: "ML",
  })).sort((a, b) => b.quantity - a.quantity);
  const oilLowRows = oilTopRows.slice().sort((a, b) => a.quantity - b.quantity);
  const containerTotals = new Map();
  containerUsage.forEach((row) => {
    const previous = containerTotals.get(row.productId) || {
      productId: row.productId,
      productName: row.productName,
      branchName: "كل الفروع",
      quantity: 0,
      outQuantity: 0,
      returnedQuantity: 0,
      unit: "PCS",
    };
    previous.quantity += row.quantity;
    previous.outQuantity += row.outQuantity;
    previous.returnedQuantity += row.returnedQuantity;
    containerTotals.set(row.productId, previous);
  });
  const containerTopRows = [...containerTotals.values()].sort((a, b) => b.quantity - a.quantity);

  const usageByProductBranch = new Map();
  [...oilUsage, ...containerUsage, ...readyUsage].forEach((row) => usageByProductBranch.set(`${row.branchId}::${row.productId}`, row));
  const coverageRows = (data.inventory || []).map((inventory) => {
    const product = productsById.get(inventory.productId) || {};
    const kind = productKind({}, product);
    const usage = usageByProductBranch.get(`${inventory.branchId}::${inventory.productId}`);
    const usedQuantity = Math.max(0, usage?.quantity || 0);
    const averagePerDay = usedQuantity / Math.max(1, daysInRange(range.from, range.to));
    const quantity = Number(inventory.quantity || 0) || 0;
    return {
      branchId: inventory.branchId,
      branchName: branchesById.get(inventory.branchId)?.name || "—",
      productId: inventory.productId,
      productName: product.name || product.productName || inventory.productId,
      category: product.category || product.oilCategory || product.subCategory || "—",
      productKind: kind,
      currentQuantity: quantity,
      usedQuantity,
      averagePerDay,
      coverageDays: averagePerDay > 0 ? quantity / averagePerDay : null,
      unit: kind === "oil" ? "ML" : kind === "container" ? "PCS" : "PCS",
    };
  }).filter((row) => ["oil", "container", "ready"].includes(row.productKind))
    .sort((a, b) => (a.coverageDays ?? Infinity) - (b.coverageDays ?? Infinity));

  const oilUsageTotal = oilUsage.reduce((sum, row) => sum + row.quantity, 0);
  const containerUsageTotal = containerUsage.reduce((sum, row) => sum + row.quantity, 0);
  const wasteRows = currentMovements.filter((row) => String(row.type || "").toLowerCase() === "waste" || String(row.movementType || "").toUpperCase() === "WASTE");
  const purchaseQuantity = purchaseRows.reduce((sum, purchase) => sum + (purchase.items || []).reduce((itemSum, item) => itemSum + (Number(item.quantity) || 0), 0), 0);
  const adjustmentQuantity = adjustmentRows.reduce((sum, row) => sum + (Number(row.qty) || 0), 0);

  const visibleBranchIds = new Set(branches.map((branch) => branch.id));
  const currentLogs = (data.logs || []).filter((row) =>
    dateInRange(row, range, ["createdAt"]) &&
    (row.branchId ? visibleBranchIds.has(row.branchId) : visibleBranchIds.size === (data.branches || []).length)
  );
  const currentPurchaseDetails = purchaseRows.flatMap((purchase) => (purchase.items || []).map((item) => {
    const product = productsById.get(item.productId) || {};
    return {
      date: recordDateKey(purchase, ["businessDate", "createdAt"]),
      branchName: purchase.branchName || "—",
      userName: purchase.userName || "—",
      productName: product.name || product.productName || item.productName || "—",
      quantity: Number(item.quantity) || 0,
      purchaseId: purchase.id,
    };
  }));

  return {
    range,
    previousRange,
    paymentSummary,
    summary: {
      grossSales: totalGrossSales,
      totalSales: Math.round((totalGrossSales + exchangeNetSales + Number.EPSILON) * 100) / 100,
      returns: totalReturns,
      exchangeCount: currentExchangeRows.length,
      exchangeReturnCredit,
      exchangeReplacementValue,
      exchangeNetSales,
      exchangeCashIn,
      exchangeCashOut,
      exchangeCashInByMethod,
      exchangeCashOutByMethod,
      paymentSummary,
      netSales,
      expenses: totalExpenses,
      invoices: totalInvoices,
      averageInvoice: calculateAverageInvoice(totalGrossSales, totalInvoices),
      expenseCount: expenseRows.length,
      refundCount: currentReturns.length,
      loans: loanRows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
      bonuses: bonusSummary.amount,
      employeeBonuses: bonusSummary.employeeAmount,
      branchDailyBonuses: bonusSummary.branchDailyAmount,
      bonusTransactions: bonusSummary.count,
      purchaseQuantity,
      adjustmentQuantity,
      oilUsageTotal,
      containerUsageTotal,
      oilOperationalConsumption: inventoryConsumption.oilSummary.operationalConsumption,
      containerOperationalConsumption: inventoryConsumption.containerSummary.operationalConsumption,
      wasteMovements: wasteRows.length,
    },
    branchRows,
    employeeRows,
    dailyRows,
    hourlyRows,
    branchHourlyRows,
    peakHour,
    quietHour,
    oilTopRows,
    oilLowRows,
    containerUsage,
    containerTopRows,
    oilUsage,
    inventoryConsumption,
    coverageRows,
    records: {
      sales: currentSales,
      returns: currentReturns,
      exchanges: currentExchangeRows,
      expenses: expenseRows,
      loans: loanRows,
      bonuses: combinedBonusRows,
      employeeBonuses: bonusRows,
      branchDailyBonuses: branchDailyBonusRows,
      purchases: purchaseRows,
      purchaseDetails: currentPurchaseDetails,
      stock: currentMovements,
      waste: wasteRows,
      adjustments: adjustmentRows,
      transfers: transferRows,
      dailyClosings: closingRows,
      logs: currentLogs,
    },
    dataWarnings: data.errors || [],
  };
}
