const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const { randomUUID } = require("crypto");
const { getReturnAmount } = require("./utils/returnAmount");
const { withLog } = require("./utils/withLog");
const { requireRoles, assertBranchAccess } = require("./utils/authorization");
const { loadSaleCatalog, applyCanonicalPricing } = require("./utils/salesPricing");
const { toPublicSaleItem, toPrivateSaleFinancials, toPublicReturnRecord, toPrivateReturnedItemCost } = require("./utils/financialData");
const {
  getBusinessDatesForMutation,
  assertBusinessDatesOpenInTransaction,
} = require("./utils/businessDateGuard");
const {
  calculateItemDiscountTotal,
  calculateInvoiceTotal,
  canApplyInvoiceDiscount,
  calculateRefundLineBreakdown,
} = require("./utils/saleDiscounts");
const {
  calculateExchangeSettlement,
  getRemainingExchangeableQuantity,
  claimUniqueExchangeSourceLine,
  validateExchangeRequestId,
  createExchangeRequestHash,
  EXCHANGE_SCHEMA_VERSION,
  EXCHANGE_PAYMENT_METHODS,
} = require("./utils/exchange");

const db = () => admin.firestore();
const {
  calculateStockReversal,
  isFullyRefundedInvoice,
} = require("./utils/transactionReversal");
const MANAGEMENT_ROLES = ["owner", "supervisor", "branch_manager", "assistant_manager"];
const SALES_ROLES = [...MANAGEMENT_ROLES, "sales"];
const PAYMENT_METHODS = new Set(["cash", "visa", "instapay"]);
const READY_TYPES = new Set(["original", "ready", "cream", "مخمرية"]);
const MAX_CART_ITEMS = 100;
const MAX_OIL_COMPONENTS = 20;

function asNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function roundMoney(value) {
  return Math.round((asNumber(value) + Number.EPSILON) * 100) / 100;
}

function requiredString(value, label, max = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new HttpsError("invalid-argument", `Invalid ${label}`);
  }
  return value.trim();
}

function validateConcreteBranch(branchId) {
  if (
    typeof branchId !== "string" ||
    !branchId.trim() ||
    branchId !== branchId.trim() ||
    branchId === "all" ||
    branchId === "__all_assigned__" ||
    branchId.includes("/")
  ) {
    throw new HttpsError("invalid-argument", "A concrete branch is required");
  }
}

function getBusinessDateKey(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date).map((part) => [part.type, part.value])
  );

  const day = new Date(Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day)
  ));
  if (Number(parts.hour) < 3) day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

function parseBackdatedSaleDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpsError("invalid-argument", "Invalid sale date");
  }
  const parsed = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new HttpsError("invalid-argument", "Invalid sale date");
  }
  const todayParts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date()).map((part) => [part.type, part.value])
  );
  const today = `${todayParts.year}-${todayParts.month}-${todayParts.day}`;
  if (value > today) throw new HttpsError("invalid-argument", "Sale date cannot be in the future");
  return parsed;
}

function cleanOilComponents(item) {
  let source = Array.isArray(item.oilComponents) ? item.oilComponents : [];
  if (!source.length && String(item.containerType || "").toLowerCase().trim() !== "oil" && asNumber(item.oilQty) > 0) {
    source = [{
      oilId: item.oilId || item.id,
      oilName: item.oilName || item.name,
      oilCategory: item.oilCategory || "",
      quantityML: asNumber(item.oilQty),
      costPerML: asNumber(item.oilCostPerML),
      cost: asNumber(item.oilCost),
    }];
  }
  if (source.length > MAX_OIL_COMPONENTS) {
    throw new HttpsError("invalid-argument", "Too many oil components");
  }
  return source.map((component) => ({
    oilId: component.oilId || component.id || null,
    oilName: String(component.oilName || ""),
    oilCategory: String(component.oilCategory || ""),
    quantityML: asNumber(component.quantityML ?? component.oilQty),
    costPerML: asNumber(component.costPerML),
    cost: asNumber(component.cost),
  }));
}

function cleanSaleCart(cart, employeeId, employeeName, caller) {
  if (!Array.isArray(cart) || cart.length === 0 || cart.length > MAX_CART_ITEMS) {
    throw new HttpsError("invalid-argument", "Cart is invalid");
  }

  return cart.map((item) => {
    if (!item || typeof item !== "object") {
      throw new HttpsError("invalid-argument", "Invalid cart item");
    }

    const qty = asNumber(item.qty, 1);
    const price = asNumber(item.price);
    const selectedMl = asNumber(item.selectedMl ?? item.oilQty);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10000 || price < 0) {
      throw new HttpsError("invalid-argument", "Invalid item quantity or price");
    }
    if (item.isReturned && !item.returnedItemId) {
      throw new HttpsError("invalid-argument", "Returned item reference is missing");
    }

    const containerType = String(item.containerType ?? "unknown");
    const oilComponents = cleanOilComponents(item);
    const cleaned = {
      employeeId: employeeId || null,
      employeeName: employeeName || caller.name || caller.displayName || caller.email || "Unknown Employee",
      id: String(item.id || ""),
      name: String(item.name || ""),
      itemType: item.itemType || "UNKNOWN",
      saleMode: item.saleMode || "UNKNOWN",
      isReturned: Boolean(item.isReturned),
      returnedItemId: item.isReturned ? item.returnedItemId || null : null,
      returnId: item.isReturned ? item.returnId || null : null,
      saleType: item.isReturned ? "RETURN_RESALE" : "SALE",
      oilId: item.oilId || item.id || null,
      oilName: item.oilName || item.name || "",
      oilCategory: item.oilCategory || "",
      oilQtyML: asNumber(item.oilQtyML),
      oilComponents: oilComponents.length ? oilComponents : (
        containerType !== "oil" && asNumber(item.oilQty) > 0
          ? [{
              oilId: item.oilId || item.id || null,
              oilName: item.oilName || item.name || "",
              oilCategory: item.oilCategory || "",
              quantityML: asNumber(item.oilQty),
              costPerML: asNumber(item.oilCostPerML),
              cost: asNumber(item.oilCost),
            }]
          : []
      ),
      size: item.size || "",
      containerName: item.containerName || "",
      containerType,
      containerId: item.containerId || null,
      qty,
      unitPrice: asNumber(item.unitPrice || item.price),
      price,
      unitDiscount: asNumber(item.unitDiscount, 0),
      oilCostPerML: asNumber(item.oilCostPerML),
      oilCost: asNumber(item.oilCost),
      containerCost: asNumber(item.containerCost),
      overheadCost: asNumber(item.overheadCost),
      unitCost: asNumber(item.unitCost),
      profit: asNumber(item.profit),
      margin: asNumber(item.margin),
      oilQty: asNumber(item.oilQty),
      selectedMl: item.selectedMl === undefined ? asNumber(item.oilQty) : selectedMl,
      pricePerMl: asNumber(item.pricePerMl),
    };

    for (const field of ["unitPrice", "oilCostPerML", "oilCost", "containerCost", "overheadCost", "unitCost", "profit", "pricePerMl"]) {
      if (!Number.isFinite(cleaned[field])) throw new HttpsError("invalid-argument", `Invalid ${field}`);
    }
    return cleaned;
  });
}

function prepareStockMovements(cart) {
  const movements = [];
  const push = (movement) => {
    const quantity = asNumber(movement.quantity);
    if (!movement.productId || quantity <= 0) return;
    movements.push({ ...movement, quantity, ref: db().collection("stock").doc() });
  };

  for (const item of cart) {
    if (item.isReturned) continue;
    const type = String(item.containerType || "").toLowerCase().trim();
    const qty = asNumber(item.qty, 1);

    if (type === "oil") {
      const oilId = item.oilId || item.id;
      const oilQuantity = asNumber(item.selectedMl ?? (asNumber(item.oilQty) * qty));
      push({
        productId: oilId,
        productName: item.oilName || item.name,
        quantity: oilQuantity,
        type: "sale", direction: "OUT", movementType: "SALE",
        movementSource: "SALE", source: "SALE", productType: "RAW_OIL", unit: "ML",
        unitCost: asNumber(item.oilCostPerML),
        totalCost: asNumber(item.oilCostPerML) * oilQuantity,
        price: asNumber(item.price),
        total: asNumber(item.pricePerMl) * oilQuantity,
      });
      continue;
    }

    const isReady = READY_TYPES.has(type);
    const primaryProductId = isReady ? item.id : (item.containerId || item.id);
    const containerCost = asNumber(item.containerCost);
    const itemPrice = asNumber(item.price);
    push({
      productId: primaryProductId,
      productName: item.name,
      quantity: qty,
      type: "sale", direction: "OUT", movementType: "SALE",
      movementSource: "SALE", source: "SALE",
      productType: isReady ? "READY_PRODUCT" : "CONTAINER",
      unit: "PCS", unitCost: containerCost,
      totalCost: containerCost * qty, price: itemPrice, total: itemPrice * qty,
    });

    let components = Array.isArray(item.oilComponents) ? item.oilComponents : [];
    if (!components.length && asNumber(item.oilQty) > 0) {
      components = [{
        oilId: item.oilId || item.id,
        oilName: item.oilName || item.name,
        quantityML: asNumber(item.oilQty),
        costPerML: asNumber(item.oilCostPerML),
        cost: asNumber(item.oilCost),
      }];
    }
    components.forEach((component, index) => {
      const oilId = component.oilId || component.id;
      const quantityPerBottle = asNumber(component.quantityML ?? component.oilQty);
      if (!oilId || quantityPerBottle <= 0) return;
      const costPerML = asNumber(component.costPerML);
      push({
        productId: oilId,
        productName: component.oilName || item.name,
        quantity: quantityPerBottle * qty,
        type: "sale", direction: "OUT", movementType: "SALE",
        movementSource: "SALE", source: "SALE", productType: "RAW_OIL", unit: "ML",
        unitCost: costPerML,
        totalCost: asNumber(component.cost) * qty,
        price: index === 0 ? asNumber(item.pricePerMl) : 0,
        total: index === 0 ? itemPrice * qty : 0,
      });
    });
  }
  return movements;
}

function addRequirement(requirements, branchId, productId, quantity, kind, name) {
  if (typeof productId !== "string" && typeof productId !== "number") throw new HttpsError("invalid-argument", "Product inventory ID is missing");
  const normalizedProductId = String(productId).trim();
  if (!normalizedProductId || normalizedProductId.includes("/") || normalizedProductId.length > 1200) {
    throw new HttpsError("invalid-argument", "Invalid product inventory ID");
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new HttpsError("invalid-argument", "Invalid stock quantity");
  }
  const key = normalizedProductId;
  const existing = requirements.get(key);
  if (existing) existing.quantity += quantity;
  else requirements.set(key, {
    productId: key,
    ref: db().collection("inventory").doc(`${branchId}_${key}`),
    quantity,
    kind,
    name: name || "المنتج",
  });
}

function buildSaleInventoryRequirements(cart, branchId) {
  const requirements = new Map();
  for (const item of cart) {
    if (item.isReturned) continue;
    const type = String(item.containerType || "").toLowerCase().trim();
    const qty = asNumber(item.qty, 1);

    if (type === "oil") {
      addRequirement(
        requirements, branchId, item.oilId || item.id,
        asNumber(item.selectedMl ?? (asNumber(item.oilQty) * qty)),
        "oil", item.oilName || item.name
      );
      continue;
    }

    const isReady = READY_TYPES.has(type);
    if (isReady) {
      addRequirement(requirements, branchId, item.id, qty, "product", item.name);
      continue;
    }

    addRequirement(requirements, branchId, item.containerId || item.id, qty, "container", item.containerName || item.name);
    const components = Array.isArray(item.oilComponents) && item.oilComponents.length
      ? item.oilComponents
      : asNumber(item.oilQty) > 0
        ? [{ oilId: item.oilId || item.id, quantityML: asNumber(item.oilQty), oilName: item.oilName || item.name }]
        : [];
    if (!components.length) throw new HttpsError("invalid-argument", "Oil composition is missing");
    for (const component of components) {
      addRequirement(
        requirements, branchId,
        component.oilId || component.id,
        asNumber(component.quantityML ?? component.oilQty) * qty,
        "oil", component.oilName || item.name
      );
    }
  }
  return requirements;
}

function validatePayment(payload, calculatedSubtotal, calculatedItemDiscountTotal) {
  const subtotal = asNumber(payload.subtotal, NaN);
  const invoiceDiscount = asNumber(payload.discount, 0);
  const total = asNumber(payload.total, NaN);
  const itemDiscountTotal = roundMoney(calculatedItemDiscountTotal);
  if (![subtotal, invoiceDiscount, total, itemDiscountTotal].every(Number.isFinite) || subtotal < 0 || invoiceDiscount < 0 || itemDiscountTotal < 0 || total < 0) {
    throw new HttpsError("invalid-argument", "Invalid invoice totals");
  }
  if (Math.abs(roundMoney(subtotal) - roundMoney(calculatedSubtotal)) > 0.02) {
    throw new HttpsError("failed-precondition", "Invoice subtotal does not match cart items");
  }
  let expectedTotal;
  try {
    expectedTotal = calculateInvoiceTotal(subtotal, itemDiscountTotal, invoiceDiscount);
  } catch (error) {
    throw new HttpsError("invalid-argument", error.message || "Invalid invoice discount values");
  }
  if (Math.abs(roundMoney(total) - expectedTotal) > 0.02) {
    throw new HttpsError("failed-precondition", "Invoice total does not match item and invoice discounts");
  }

  const payments = Array.isArray(payload.payments) ? payload.payments : [];
  if (payments.length === 0 || payments.length > 3) {
    throw new HttpsError("invalid-argument", "Payment details are required");
  }
  const seen = new Set();
  const cleanedPayments = payments.map((payment) => {
    const method = String(payment?.method || "").toLowerCase();
    const amount = asNumber(payment?.amount, NaN);
    if (!PAYMENT_METHODS.has(method) || !Number.isFinite(amount) || amount < 0 || seen.has(method)) {
      throw new HttpsError("invalid-argument", "Invalid payment details");
    }
    seen.add(method);
    return { method, amount: roundMoney(amount) };
  });
  const paidCents = cleanedPayments.reduce((sum, payment) => sum + Math.round(payment.amount * 100), 0);
  const totalCents = Math.round(total * 100);
  if (cleanedPayments.length === 0 || (totalCents > 0 && cleanedPayments.some((payment) => payment.amount <= 0))) {
    throw new HttpsError("invalid-argument", "Payment amount must be greater than zero");
  }
  if (paidCents !== totalCents) throw new HttpsError("failed-precondition", "Paid amount must equal invoice total");
  const expectedMethod = cleanedPayments.length > 1 ? "mixed" : cleanedPayments[0].method;
  if (String(payload.paymentMethod || "") !== expectedMethod) {
    throw new HttpsError("failed-precondition", "Payment method does not match payment details");
  }
  return {
    subtotal: roundMoney(subtotal),
    itemDiscountTotal,
    invoiceDiscount: roundMoney(invoiceDiscount),
    discount: roundMoney(itemDiscountTotal + invoiceDiscount),
    total: roundMoney(total),
    payments: cleanedPayments,
  };
}

/**
 * Unlimited invoice-level discounts are restricted to Owner. Per-piece
 * discounts are validated separately and are capped at EGP 50 per unit.
 */
function assertDiscountPermission(caller, discount) {
  if (!canApplyInvoiceDiscount(caller?.role, discount)) {
    throw new HttpsError("permission-denied", "Only the owner can apply an invoice discount");
  }
}

// Exposed for the focused permission unit test; functions/index.js exports only
// the callable endpoints below, so this helper is not deployed as a callable.
exports._assertDiscountPermission = assertDiscountPermission;

exports.createSale = onCall(
  withLog(
    { action: "CREATE_INVOICE", module: "Sales", severity: "success" },
    async (request) => {
      const { uid, caller } = await requireRoles(request, SALES_ROLES);
      const payload = request.data || {};
      const branchId = payload.branchToUse;
      validateConcreteBranch(branchId);
      assertBranchAccess(caller, branchId);

      const customerName = requiredString(payload.customerName, "customer name", 150);
      const customerPhone = requiredString(payload.customerPhone, "customer phone", 40);
      const employeeId = requiredString(payload.employeeId, "employee ID", 150);
      const branchPreflight = await db().collection("branches").doc(branchId).get();
      if (!branchPreflight.exists) throw new HttpsError("not-found", "Branch not found");
      const branchPreflightData = branchPreflight.data() || {};
      if (
        branchPreflightData.archived === true ||
        branchPreflightData.isArchived === true ||
        ["disabled", "inactive", "archived"].includes(String(branchPreflightData.status || "").toLowerCase())
      ) {
        throw new HttpsError("failed-precondition", "Archived branches cannot process sales");
      }
      const employee = (Array.isArray(branchPreflightData.employees) ? branchPreflightData.employees : [])
        .find((entry) => String(entry?.id || "") === employeeId);
      if (!employee || typeof employee.name !== "string" || !employee.name.trim()) {
        throw new HttpsError("failed-precondition", "Selected salesperson is not registered in this branch");
      }
      if (caller.role === "sales") {
        const assignment = (Array.isArray(caller.employeeAssignments) ? caller.employeeAssignments : [])
          .find((entry) => entry?.branchId === branchId && entry?.employeeId === employeeId);
        if (!assignment) throw new HttpsError("permission-denied", "Your sales account is not linked to this employee in the selected branch");
      }
      const employeeName = employee.name.trim();
      const rawCart = payload.cart;
      let cart = cleanSaleCart(rawCart, employeeId, employeeName, caller);
      const catalog = await loadSaleCatalog(db(), cart);

      // Returned stock is repriced from the immutable return record, never from
      // cart values sent by the browser. Availability is checked again in the
      // checkout transaction to prevent concurrent resale.
      for (const item of cart.filter((entry) => entry.isReturned)) {
        const returnedSnap = await db().collection("returned_items").doc(item.returnedItemId).get();
        if (!returnedSnap.exists) throw new HttpsError("not-found", "Returned item not found");
        const returnedData = returnedSnap.data() || {};
        if (returnedData.status !== "available" || returnedData.branchId !== branchId) {
          throw new HttpsError("failed-precondition", "Returned item is no longer available in this branch");
        }
        const returnedCostSnap = await db().collection("returnedItemCosts").doc(item.returnedItemId).get();
        const returnedCostData = returnedCostSnap.exists ? returnedCostSnap.data() || {} : {};
        const returnedPrice = asNumber(returnedData.price, NaN);
        if (!Number.isFinite(returnedPrice) || returnedPrice <= 0) throw new HttpsError("failed-precondition", "Returned item has no valid resale price");
        item.price = returnedPrice;
        item.unitPrice = returnedPrice;
        item.name = String(returnedData.name || item.name || "");
        item.oilComponents = Array.isArray(returnedCostData.oilComponents)
          ? returnedCostData.oilComponents
          : (Array.isArray(returnedData.oilComponents) ? returnedData.oilComponents : item.oilComponents);
        item.unitCost = Math.max(0, asNumber(returnedCostData.unitCost));
        item.oilCost = Math.max(0, asNumber(returnedCostData.oilCost));
        item.containerCost = Math.max(0, asNumber(returnedCostData.containerCost));
        item.oilCostPerML = Math.max(0, asNumber(returnedCostData.oilCostPerML));
        item.profit = roundMoney(returnedPrice - item.unitCost);
        item.margin = returnedPrice > 0 ? Number(((item.profit / returnedPrice) * 100).toFixed(2)) : 0;
      }
      cart = applyCanonicalPricing(cart, catalog);
      const cleanedCart = cart.map((item) => ({ ...item, saleLineId: item.saleLineId || randomUUID() }));

      const cartSubtotal = roundMoney(cart.reduce((sum, item) => {
        const isOil = String(item.containerType || "").toLowerCase().trim() === "oil";
        return sum + (isOil
          ? asNumber(item.pricePerMl) * asNumber(item.selectedMl ?? item.oilQty)
          : asNumber(item.price) * asNumber(item.qty));
      }, 0));
      let itemDiscountTotal = 0;
      try {
        itemDiscountTotal = calculateItemDiscountTotal(cart);
      } catch (error) {
        throw new HttpsError("invalid-argument", error.message || "Invalid per-piece discount");
      }
      const totals = validatePayment(payload, cartSubtotal, itemDiscountTotal);
      assertDiscountPermission(caller, totals.invoiceDiscount);

      const isOwnerBackdatedSale = Boolean(payload.saleDate);
      if (isOwnerBackdatedSale && caller.role !== "owner") {
        throw new HttpsError("permission-denied", "Only the owner can backdate a sale");
      }
      const selectedSaleDate = isOwnerBackdatedSale
        ? parseBackdatedSaleDate(payload.saleDate)
        : null;
      const businessDate = selectedSaleDate
        ? String(payload.saleDate)
        : getBusinessDateKey(new Date());

      const returnedItems = cleanedCart.filter((item) => item.isReturned);
      const newItems = cleanedCart.filter((item) => !item.isReturned);
      const returnedTotal = roundMoney(returnedItems.reduce((sum, item) => {
        const isOil = String(item.containerType || "").toLowerCase() === "oil";
        return sum + (isOil
          ? asNumber(item.pricePerMl) * asNumber(item.selectedMl ?? item.oilQty)
          : asNumber(item.price) * asNumber(item.qty));
      }, 0));
      const newTotal = roundMoney(totals.total - returnedTotal);
      const saleType = returnedItems.length === 0
        ? "SALE"
        : newItems.length === 0 ? "RETURN_RESALE" : "MIXED";

      const totalCost = roundMoney(cleanedCart.reduce((sum, item) => sum + asNumber(item.unitCost) * asNumber(item.qty), 0));

      // Per-piece discounts reduce the corresponding item's realized profit.
      // The owner-only invoice discount is then deducted once from invoice profit.
      for (const item of cleanedCart) {
        const itemDiscount = Math.max(0, asNumber(item.unitDiscount));
        const netUnitPrice = Math.max(0, asNumber(item.price) - itemDiscount);
        item.profit = roundMoney(asNumber(item.profit) - itemDiscount);
        item.margin = netUnitPrice > 0
          ? Number(((item.profit / netUnitPrice) * 100).toFixed(2))
          : 0;
      }
      const totalProfit = roundMoney(
        cleanedCart.reduce((sum, item) => sum + asNumber(item.profit) * asNumber(item.qty), 0)
          - totals.invoiceDiscount
      );
      const overallMargin = totals.total > 0 ? Number(((totalProfit / totals.total) * 100).toFixed(2)) : 0;
      const totalQty = cleanedCart.reduce((sum, item) => sum + (
        String(item.containerType).toLowerCase() === "oil"
          ? asNumber(item.selectedMl ?? item.oilQty)
          : asNumber(item.qty)
      ), 0);

      const movements = prepareStockMovements(cleanedCart);
      const inventoryRequirements = buildSaleInventoryRequirements(cleanedCart, branchId);
      const invoiceRef = db().collection("sales").doc();
      const saleFinancialRef = db().collection("saleFinancials").doc(invoiceRef.id);
      const counterRef = db().collection("counters").doc(branchId);
      const branchRef = db().collection("branches").doc(branchId);
      const customersRef = db().collection("customers");
      const phoneQuery = customersRef.where("phone", "==", customerPhone).limit(1);
      const returnedIdSet = new Set();
      for (const item of returnedItems) {
        if (
          typeof item.returnedItemId !== "string" ||
          !item.returnedItemId.trim() ||
          item.returnedItemId.includes("/") ||
          item.returnedItemId.length > 1500 ||
          returnedIdSet.has(item.returnedItemId)
        ) {
          throw new HttpsError("invalid-argument", "Returned item is missing or duplicated");
        }
        if (item.returnId && (typeof item.returnId !== "string" || item.returnId.includes("/") || item.returnId.length > 1500)) {
          throw new HttpsError("invalid-argument", "Invalid return record reference");
        }
        returnedIdSet.add(item.returnedItemId);
      }

      const txResult = await db().runTransaction(async (transaction) => {
        const branchSnap = await transaction.get(branchRef);
        const counterSnap = await transaction.get(counterRef);
        const customerQuerySnap = await transaction.get(phoneQuery);
        if (!branchSnap.exists) throw new HttpsError("not-found", "Branch not found");
        const branchData = branchSnap.data() || {};
        if (
          branchData.archived === true ||
          branchData.isArchived === true ||
          ["disabled", "inactive", "archived"].includes(String(branchData.status || "").toLowerCase())
        ) {
          throw new HttpsError("failed-precondition", "Archived branches cannot process sales");
        }
        if (!counterSnap.exists) throw new HttpsError("failed-precondition", "Invoice counter not found for this branch");
        const customerDoc = customerQuerySnap.empty ? null : customerQuerySnap.docs[0];
        const customerRef = customerDoc ? customerDoc.ref : customersRef.doc();

        const returnedDocs = new Map();
        const returnRecords = new Map();
        for (const item of returnedItems) {
          const returnedRef = db().collection("returned_items").doc(item.returnedItemId);
          const returnedSnap = await transaction.get(returnedRef);
          if (!returnedSnap.exists) throw new HttpsError("not-found", "Returned item not found");
          const returnedData = returnedSnap.data() || {};
          if (returnedData.status !== "available") throw new HttpsError("failed-precondition", "Returned item is not available");
          if (returnedData.branchId !== branchId) throw new HttpsError("permission-denied", "Returned item belongs to another branch");
          returnedDocs.set(item.returnedItemId, { ref: returnedRef, data: returnedData });

          if (item.returnId && !returnRecords.has(item.returnId)) {
            const returnRef = db().collection("returns").doc(item.returnId);
            const returnSnap = await transaction.get(returnRef);
            if (!returnSnap.exists) throw new HttpsError("not-found", "Original return record not found");
            returnRecords.set(item.returnId, { ref: returnRef, data: returnSnap.data() || {} });
          }
        }

        for (const record of returnRecords.values()) {
          const siblingIds = Array.isArray(record.data.returnedItemIds) ? record.data.returnedItemIds : [];
          for (const siblingId of siblingIds) {
            if (returnedDocs.has(siblingId)) continue;
            const siblingRef = db().collection("returned_items").doc(siblingId);
            const siblingSnap = await transaction.get(siblingRef);
            if (!siblingSnap.exists) throw new HttpsError("failed-precondition", "A returned item linked to this return is missing");
            returnedDocs.set(siblingId, { ref: siblingRef, data: siblingSnap.data() || {} });
          }
        }

        // Each sale movement now writes one public stock row and one private
        // stockFinancials row. Keep the transaction comfortably below Firestore's
        // 500-write ceiling, including inventory and returned-item updates.
        if ((movements.length * 2) + inventoryRequirements.size + returnedDocs.size + returnRecords.size + 4 > 450) {
          throw new HttpsError("invalid-argument", "This invoice contains too many stock movements. Split it into smaller invoices.");
        }

        const inventoryEntries = [];
        for (const requirement of inventoryRequirements.values()) {
          const inventorySnap = await transaction.get(requirement.ref);
          if (!inventorySnap.exists) {
            throw new HttpsError("failed-precondition", `Inventory record missing for ${requirement.name}`);
          }
          const current = asNumber(inventorySnap.data()?.quantity, NaN);
          if (!Number.isFinite(current) || current < requirement.quantity) {
            throw new HttpsError("failed-precondition", `Insufficient stock for ${requirement.name}. Available ${Number.isFinite(current) ? current : 0}, required ${requirement.quantity}`);
          }
          inventoryEntries.push({ ...requirement, before: current, after: current - requirement.quantity });
        }

        await assertBusinessDatesOpenInTransaction(transaction, db(), branchId, [businessDate]);

        const newNumber = asNumber(counterSnap.data()?.lastNumber) + 1;
        const branchCode = String(branchData.code || "BRCH");
        const branchName = String(branchData.name || "Unknown");
        const invoiceNumber = `${branchCode}-${String(newNumber).padStart(4, "0")}`;
        const now = FieldValue.serverTimestamp();

        // All Firestore reads are complete. Writes start here.
        transaction.update(counterRef, { lastNumber: newNumber });
        for (const entry of inventoryEntries) {
          transaction.update(entry.ref, {
            quantity: FieldValue.increment(-entry.quantity),
            updatedAt: now,
          });
        }

        for (const movement of movements) {
          const publicMovement = {
            productId: movement.productId,
            productName: movement.productName || "",
            quantity: movement.quantity,
            type: movement.type,
            direction: movement.direction,
            movementType: movement.movementType,
            movementSource: movement.movementSource,
            source: movement.source,
            productType: movement.productType,
            unit: movement.unit,
            price: movement.price,
            total: movement.total,
            branchId,
            branchName,
            invoiceDocId: invoiceRef.id,
            invoiceNumber,
            employeeId: employeeId || null,
            employeeName,
            businessDate,
            createdAt: now,
          };
          transaction.set(movement.ref, publicMovement);
          transaction.set(db().collection("stockFinancials").doc(movement.ref.id), {
            stockLogId: movement.ref.id,
            branchId,
            invoiceDocId: invoiceRef.id,
            invoiceNumber,
            unitCost: movement.unitCost,
            totalCost: movement.totalCost,
            createdAt: now,
            version: 1,
          });
        }

        for (const item of returnedItems) {
          const entry = returnedDocs.get(item.returnedItemId);
          transaction.update(entry.ref, {
            status: "sold",
            soldAt: now,
            soldInvoiceId: invoiceRef.id,
          });
        }
        for (const record of returnRecords.values()) {
          const ids = Array.isArray(record.data.returnedItemIds) ? record.data.returnedItemIds : [];
          const allSold = ids.length > 0 && ids.every((id) => {
            if (returnedIdSet.has(id)) return true;
            return returnedDocs.get(id)?.data?.status === "sold";
          });
          transaction.update(record.ref, { status: allSold ? "sold" : "returned" });
        }

        if (customerDoc) {
          transaction.update(customerRef, {
            name: customerName,
            totalSpent: FieldValue.increment(totals.total),
            ordersCount: FieldValue.increment(1),
            lastPurchase: now,
          });
        } else {
          transaction.set(customerRef, {
            name: customerName,
            phone: customerPhone,
            totalSpent: totals.total,
            totalRefunded: 0,
            ordersCount: 1,
            lastPurchase: now,
            notes: "",
            tags: [],
            createdAt: now,
          });
        }

        transaction.set(invoiceRef, {
          customerId: customerRef.id,
          invoiceNumber,
          saleType,
          newItemsCount: newItems.length,
          returnedItemsCount: returnedItems.length,
          newTotal,
          returnedTotal,
          items: cleanedCart.map((item) => ({
            ...toPublicSaleItem(item),
            unitDiscount: roundMoney(asNumber(item.unitDiscount)),
          })),
          subtotal: totals.subtotal,
          itemDiscountTotal: totals.itemDiscountTotal,
          invoiceDiscount: totals.invoiceDiscount,
          discount: totals.discount,
          total: totals.total,
          paymentMethod: payload.paymentMethod,
          payments: totals.payments,
          customerName,
          customerPhone,
          branchId,
          branchName,
          createdAt: now,
          saleDate: selectedSaleDate ? Timestamp.fromDate(selectedSaleDate) : now,
          businessDate,
          status: "completed",
          totalQty,
          refundedQty: 0,
          refundedMl: 0,
          employeeId: employeeId || null,
          employeeName,
          enteredBy: caller.name || caller.displayName || caller.email || "Unknown User",
          enteredById: uid,
        });
        transaction.set(saleFinancialRef, {
          invoiceId: invoiceRef.id,
          branchId,
          createdAt: now,
          ...toPrivateSaleFinancials(cleanedCart, { totalCost, totalProfit, overallMargin }),
        });

        return { invoiceNumber, branchName, branchCode, customerId: customerRef.id };
      });

      return {
        success: true,
        branchId,
        branchName: txResult.branchName,
        targetId: invoiceRef.id,
        targetName: txResult.invoiceNumber,
        invoiceId: invoiceRef.id,
        invoiceNumber: txResult.invoiceNumber,
        before: null,
        after: {
          invoiceId: invoiceRef.id,
          invoiceNumber: txResult.invoiceNumber,
          total: totals.total,
          stockMovementCount: movements.length,
        },
        logDetails: {
          invoiceNumber: txResult.invoiceNumber,
          saleType,
          subtotal: totals.subtotal,
          itemDiscountTotal: totals.itemDiscountTotal,
          invoiceDiscount: totals.invoiceDiscount,
          discount: totals.discount,
          total: totals.total,
          paymentMethod: payload.paymentMethod,
          payments: totals.payments,
          customerName,
          customerPhone,
          employeeId,
          employeeName,
          itemsCount: cleanedCart.length,
          totalQty,
        },
      };
    }
  )
);

function addInventoryRestore(map, branchId, productId, quantity, productName, unit, productType) {
  if (typeof productId !== "string" && typeof productId !== "number") throw new HttpsError("failed-precondition", "Invoice item has no inventory product ID");
  productId = String(productId).trim();
  if (!productId || productId.includes("/") || productId.length > 1200) throw new HttpsError("failed-precondition", "Invoice item has an invalid inventory product ID");
  const amount = asNumber(quantity);
  if (!Number.isFinite(amount) || amount < 0) throw new HttpsError("failed-precondition", "Invalid invoice item quantity");
  if (amount === 0) return;
  const key = String(productId);
  if (map.has(key)) map.get(key).quantity += amount;
  else map.set(key, {
    productId: key,
    ref: db().collection("inventory").doc(`${branchId}_${key}`),
    quantity: amount,
    productName: productName || "المنتج",
    unit: unit || "PCS",
    productType: productType || "CONTAINER",
  });
}

exports.cancelInvoice = onCall(
  withLog(
    { action: "CANCEL_INVOICE", module: "Sales", severity: "warning" },
    async (request) => {
      const { uid, caller } = await requireRoles(request, MANAGEMENT_ROLES);
      const invoiceId = requiredString(request.data?.invoiceId, "invoice ID", 150);
      if (invoiceId.includes("/")) throw new HttpsError("invalid-argument", "Invalid invoice ID");
      const reason = typeof request.data?.reason === "string" ? request.data.reason.trim().slice(0, 500) : "";
      const cancellationBusinessDate = getBusinessDateKey(new Date());
      const saleRef = db().collection("sales").doc(invoiceId);

      const result = await db().runTransaction(async (transaction) => {
        const saleSnap = await transaction.get(saleRef);
        if (!saleSnap.exists) throw new HttpsError("not-found", "INVOICE_NOT_FOUND");
        const invoice = saleSnap.data() || {};
        const branchId = invoice.branchId;
        validateConcreteBranch(branchId);
        assertBranchAccess(caller, branchId);
        if (invoice.status === "cancelled") throw new HttpsError("failed-precondition", "INVOICE_ALREADY_CANCELLED");
        if (invoice.isExchangeReplacement === true) {
          throw new HttpsError("failed-precondition", "Exchange replacement invoices cannot be cancelled independently");
        }
        const returnsSnap = await transaction.get(
          db().collection("returns").where("invoiceDocId", "==", invoiceId)
        );
        const customerSnap = invoice.customerId
          ? await transaction.get(db().collection("customers").doc(invoice.customerId))
          : null;
        if (!returnsSnap.empty) throw new HttpsError("failed-precondition", "INVOICE_HAS_REFUND");
        const cancellationPayments = Array.isArray(invoice.payments) && invoice.payments.length
          ? invoice.payments
          : [{ method: invoice.paymentMethod || "cash", amount: invoice.total }];
        const normalizedCancellationPayments = cancellationPayments.map((payment) => {
          const method = String(payment?.method || "").toLowerCase();
          const amount = asNumber(payment?.amount, NaN);
          if (!PAYMENT_METHODS.has(method) || !Number.isFinite(amount) || amount < 0) {
            throw new HttpsError("failed-precondition", "Invoice payment breakdown is invalid; reconcile payment methods before cancelling");
          }
          return { method, amount: roundMoney(amount) };
        }).filter((payment) => payment.amount > 0);
        const paymentCents = normalizedCancellationPayments.reduce((sum, payment) => sum + Math.round(payment.amount * 100), 0);
        if (paymentCents !== Math.round(asNumber(invoice.total) * 100)) {
          throw new HttpsError("failed-precondition", "Invoice payment breakdown does not match its total; reconcile it before cancelling");
        }
        const hasRefundHistory = invoice.hasRefund === true ||
          asNumber(invoice.refundedQty) > 0 || asNumber(invoice.refundedMl) > 0 || asNumber(invoice.refundedAmount) > 0;
        if (hasRefundHistory) throw new HttpsError("failed-precondition", "INVOICE_HAS_REFUND");

        const items = Array.isArray(invoice.items) ? invoice.items : [];
        if (!items.length) throw new HttpsError("failed-precondition", "INVOICE_ITEMS_MISSING");

        const restores = new Map();
        const returnedItemsToRestore = new Map();
        const returnDocsToRestore = new Map();
        for (const item of items) {
          const qty = asNumber(item.qty ?? 1, NaN);
          if (!Number.isFinite(qty) || qty < 0) throw new HttpsError("failed-precondition", "INVALID_INVOICE_ITEM_QUANTITY");
          const type = String(item.containerType || "").toLowerCase().trim();
          if (item.isReturned) {
            if (!item.returnedItemId) throw new HttpsError("failed-precondition", "MISSING_RETURNED_ITEM_ID");
            returnedItemsToRestore.set(item.returnedItemId, {
              ref: db().collection("returned_items").doc(item.returnedItemId),
            });
            if (item.returnId) returnDocsToRestore.set(item.returnId, {
              ref: db().collection("returns").doc(item.returnId),
            });
            continue;
          }
          if (type === "oil") {
            addInventoryRestore(
              restores, branchId, item.oilId || item.id,
              item.selectedMl ?? (asNumber(item.oilQty) * qty),
              item.oilName || item.name, "ML", "RAW_OIL"
            );
            continue;
          }
          if (READY_TYPES.has(type)) {
            addInventoryRestore(restores, branchId, item.id, qty, item.name, "PCS", "READY_PRODUCT");
            continue;
          }
          addInventoryRestore(restores, branchId, item.containerId || item.id, qty, item.containerName || item.name, "PCS", "CONTAINER");
          let components = Array.isArray(item.oilComponents) ? item.oilComponents : [];
          if (!components.length && asNumber(item.oilQty) > 0) {
            components = [{ oilId: item.oilId || item.id, oilName: item.oilName || item.name, quantityML: asNumber(item.oilQty) }];
          }
          for (const component of components) {
            addInventoryRestore(
              restores, branchId, component.oilId || component.id,
              asNumber(component.quantityML ?? component.oilQty) * qty,
              component.oilName || item.name, "ML", "RAW_OIL"
            );
          }
        }

        const inventoryEntries = [];
        for (const restore of restores.values()) {
          const snap = await transaction.get(restore.ref);
          if (!snap.exists) throw new HttpsError("failed-precondition", "INVENTORY_ITEM_NOT_FOUND");
          const data = snap.data() || {};
          if (data.branchId && data.branchId !== branchId) throw new HttpsError("permission-denied", "Inventory branch mismatch");
          const before = asNumber(data.quantity, NaN);
          if (!Number.isFinite(before) || before < 0) throw new HttpsError("failed-precondition", "Invalid inventory quantity");
          inventoryEntries.push({ ...restore, before, after: before + restore.quantity });
        }

        for (const returnedItem of returnedItemsToRestore.values()) {
          const snap = await transaction.get(returnedItem.ref);
          if (!snap.exists) throw new HttpsError("failed-precondition", "RETURNED_ITEM_NOT_FOUND");
          const data = snap.data() || {};
          if (data.status !== "sold") throw new HttpsError("failed-precondition", "RETURNED_ITEM_NOT_SOLD");
          if (data.soldInvoiceId && data.soldInvoiceId !== invoiceId) {
            throw new HttpsError("failed-precondition", "RETURNED_ITEM_SOLD_BY_ANOTHER_INVOICE");
          }
        }
        for (const returnDoc of returnDocsToRestore.values()) {
          const snap = await transaction.get(returnDoc.ref);
          returnDoc.exists = snap.exists;
        }

        await assertBusinessDatesOpenInTransaction(
          transaction,
          db(),
          branchId,
          getBusinessDatesForMutation({
            mutationType: "cancelInvoice",
            sourceRecord: invoice,
            operationBusinessDate: cancellationBusinessDate,
          })
        );

        const customerData = customerSnap?.exists ? customerSnap.data() || {} : null;
        const now = FieldValue.serverTimestamp();
        const cancellationReturnId = randomUUID();
        const cancellationReturnRows = normalizedCancellationPayments.map((payment) => ({
          ref: db().collection("returns").doc(),
          data: {
            invoiceId: invoice.invoiceNumber || invoiceId,
            invoiceDocId: invoiceId,
            productId: "INVOICE_CANCELLATION",
            productName: "Invoice cancellation",
            productType: "adjustment",
            category: "cancellation",
            quantity: 1,
            amount: payment.amount,
            price: payment.amount,
            priceBasis: "line_total",
            grossPrice: payment.amount,
            type: "refund",
            status: "cancelled",
            branchId,
            branchName: invoice.branchName || "",
            businessDate: cancellationBusinessDate,
            employeeId: invoice.employeeId || null,
            employeeName: invoice.employeeName || "",
            returnId: cancellationReturnId,
            performedBy: uid,
            performedByName: caller.name || caller.displayName || caller.email || "",
            refundPaymentMethod: payment.method,
            refundDate: now,
            originalSaleDate: invoice.saleDate || invoice.createdAt || null,
            isInvoiceCancellation: true,
            createdAt: now,
          },
        }));
        if (inventoryEntries.length + returnedItemsToRestore.size + returnDocsToRestore.size + cancellationReturnRows.length + 3 > 450) {
          throw new HttpsError("failed-precondition", "Invoice has too many restoration records to cancel safely");
        }
        const stockRows = inventoryEntries.map((entry) => ({
          ref: db().collection("stock").doc(),
          data: {
            productId: entry.productId,
            productName: entry.productName,
            quantity: entry.quantity,
            before: entry.before,
            after: entry.after,
            type: "cancel",
            direction: "IN",
            movementType: "INVOICE_CANCEL",
            movementSource: "INVOICE_CANCEL",
            source: "INVOICE_CANCEL",
            productType: entry.productType,
            unit: entry.unit,
            branchId,
            branchName: invoice.branchName || "",
            invoiceDocId: invoiceId,
            invoiceId: invoice.invoiceNumber || "",
            employeeId: uid,
            employeeName: caller.name || caller.displayName || caller.email || "",
            businessDate: cancellationBusinessDate,
            createdAt: now,
          },
        }));

        // All reads are finished; begin writes.
        for (const entry of inventoryEntries) transaction.update(entry.ref, { quantity: entry.after, updatedAt: now });
        for (const row of stockRows) transaction.set(row.ref, row.data);
        for (const row of cancellationReturnRows) transaction.set(row.ref, row.data);
        for (const returnedItem of returnedItemsToRestore.values()) {
          transaction.update(returnedItem.ref, { status: "available", soldAt: null, soldInvoiceId: null });
        }
        for (const returnDoc of returnDocsToRestore.values()) {
          if (returnDoc.exists) transaction.update(returnDoc.ref, { status: "returned" });
        }
        transaction.update(saleRef, {
          status: "cancelled",
          cancelledAt: now,
          cancelledBy: uid,
          cancelledByName: caller.name || caller.displayName || caller.email || "",
          cancelReason: reason,
        });
        if (invoice.customerId && customerData) {
          transaction.update(db().collection("customers").doc(invoice.customerId), {
            totalSpent: Math.max(0, roundMoney(asNumber(customerData.totalSpent) - asNumber(invoice.total))),
            ordersCount: Math.max(0, asNumber(customerData.ordersCount) - 1),
          });
        }
        return {
          branchId,
          branchName: invoice.branchName || "",
          invoiceNumber: invoice.invoiceNumber || invoiceId,
          total: asNumber(invoice.total),
          customerStatsReversed: Boolean(customerData),
          inventoryCount: inventoryEntries.length,
        };
      });

      return {
        success: true,
        branchId: result.branchId,
        branchName: result.branchName,
        targetId: invoiceId,
        targetName: result.invoiceNumber,
        before: { status: "completed" },
        after: { status: "cancelled", inventoryRecordsRestored: result.inventoryCount },
        logDetails: {
          invoiceNumber: result.invoiceNumber,
          cancelledAmount: result.total,
          cancelReason: reason,
          customerStatsReversed: result.customerStatsReversed,
        },
      };
    }
  )
);


/**
 * Reverses a completed invoice together with its complete mistaken refund
 * chain. This intentionally does not delete source documents: operational
 * records are marked reversed and offsetting stock movements are appended.
 *
 * Supported scope: ordinary full-refund sale invoices whose returned items
 * are still available. Exchange chains and partial refunds are rejected rather
 * than guessed.
 */
exports.reverseSaleRefund = onCall(
  withLog(
    { action: "REVERSE_SALE_REFUND", module: "Sales", severity: "warning" },
    async (request) => {
      const { uid, caller } = await requireRoles(request, ["owner"]);
      const invoiceId = requiredString(request.data?.invoiceId, "invoice ID", 150);
      if (invoiceId.includes("/")) throw new HttpsError("invalid-argument", "Invalid invoice ID");
      const reason = requiredString(request.data?.reason, "reversal reason", 500);
      const saleRef = db().collection("sales").doc(invoiceId);
      // A deterministic reversal document makes the operation idempotent.
      const reversalRef = db().collection("transactionReversals").doc(invoiceId);
      const operationBusinessDate = getBusinessDateKey(new Date());

      const result = await db().runTransaction(async (transaction) => {
        const [saleSnap, existingReversalSnap] = await Promise.all([
          transaction.get(saleRef),
          transaction.get(reversalRef),
        ]);

        if (!saleSnap.exists) throw new HttpsError("not-found", "INVOICE_NOT_FOUND");
        if (existingReversalSnap.exists) throw new HttpsError("already-exists", "TRANSACTION_ALREADY_REVERSED");

        const invoice = saleSnap.data() || {};
        const branchId = invoice.branchId;
        validateConcreteBranch(branchId);
        assertBranchAccess(caller, branchId);

        if (invoice.status !== "completed" || invoice.transactionReversed === true) {
          throw new HttpsError("failed-precondition", "Only an active completed invoice can be reversed");
        }
        if (
          invoice.isExchangeReplacement === true ||
          invoice.hasExchange === true ||
          invoice.exchangeId ||
          invoice.exchangeRootInvoiceId ||
          String(invoice.saleType || "").toUpperCase().includes("EXCHANGE")
        ) {
          throw new HttpsError("failed-precondition", "Exchange transactions must be reversed as a complete exchange chain");
        }

        const returnsQuery = db().collection("returns").where("invoiceDocId", "==", invoiceId);
        const stockQuery = db().collection("stock").where("invoiceDocId", "==", invoiceId);
        const customerRef = invoice.customerId
          ? db().collection("customers").doc(String(invoice.customerId))
          : null;
        const customerSalesQuery = customerRef
          ? db().collection("sales").where("customerId", "==", String(invoice.customerId)).limit(500)
          : null;

        const [returnsSnap, stockSnap, customerSnap, customerSalesSnap] = await Promise.all([
          transaction.get(returnsQuery),
          transaction.get(stockQuery),
          customerRef ? transaction.get(customerRef) : Promise.resolve(null),
          customerSalesQuery ? transaction.get(customerSalesQuery) : Promise.resolve(null),
        ]);

        if (returnsSnap.empty) {
          throw new HttpsError("failed-precondition", "INVOICE_HAS_NO_REFUND_TO_REVERSE");
        }
        if (returnsSnap.size > 250 || stockSnap.size > 250) {
          throw new HttpsError("failed-precondition", "TRANSACTION_TOO_LARGE_TO_REVERSE_SAFELY");
        }
        if (customerSalesSnap && customerSalesSnap.size >= 500) {
          throw new HttpsError("failed-precondition", "CUSTOMER_HISTORY_TOO_LARGE_TO_REVERSE_SAFELY");
        }

        const returnRows = returnsSnap.docs.map((doc) => ({ id: doc.id, ref: doc.ref, ...doc.data() }));
        if (returnRows.some((row) => (
          row.status === "reversed" ||
          row.isReversed === true ||
          row.isInvoiceCancellation === true ||
          String(row.category || "").toLowerCase() === "cancellation" ||
          String(row.type || "").toLowerCase() !== "refund" ||
          row.branchId !== branchId
        ))) {
          throw new HttpsError("failed-precondition", "REFUND_HISTORY_CONTAINS_UNSUPPORTED_OR_REVERSED_RECORDS");
        }

        if (!isFullyRefundedInvoice(invoice, returnRows)) {
          throw new HttpsError("failed-precondition", "ONLY_FULLY_REFUNDED_INVOICES_CAN_BE_REVERSED");
        }

        const refundTotal = roundMoney(returnRows.reduce((sum, row) => sum + getReturnAmount(row), 0));
        if (!Number.isFinite(refundTotal) || refundTotal <= 0) {
          throw new HttpsError("failed-precondition", "INVALID_REFUND_TOTAL");
        }

        const returnedItemIds = [...new Set(returnRows.flatMap((row) => (
          Array.isArray(row.returnedItemIds) ? row.returnedItemIds : []
        )).map((id) => String(id || "").trim()).filter(Boolean))];
        if (returnedItemIds.length > 250) {
          throw new HttpsError("failed-precondition", "TOO_MANY_RETURNED_ITEMS_TO_REVERSE");
        }

        const returnedItemRefs = returnedItemIds.map((id) => ({
          id,
          ref: db().collection("returned_items").doc(id),
        }));
        const returnedItemSnaps = await Promise.all(
          returnedItemRefs.map((entry) => transaction.get(entry.ref))
        );
        const returnedItems = returnedItemRefs.map((entry, index) => {
          const snap = returnedItemSnaps[index];
          if (!snap.exists) throw new HttpsError("failed-precondition", "RETURNED_ITEM_NOT_FOUND");
          const data = snap.data() || {};
          if (
            data.status !== "available" ||
            data.branchId !== branchId ||
            data.invoiceDocId !== invoiceId ||
            data.soldInvoiceId
          ) {
            throw new HttpsError("failed-precondition", "RETURNED_ITEM_IS_NOT_AVAILABLE_FOR_REVERSAL");
          }
          return { ...entry, data };
        });

        const stockMovements = stockSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        if (!stockMovements.length) {
          throw new HttpsError("failed-precondition", "INVOICE_STOCK_LEDGER_MISSING");
        }
        if (stockMovements.some((movement) => (
          movement.branchId !== branchId ||
          movement.transactionReversalId ||
          movement.movementType === "TRANSACTION_REVERSAL" ||
          movement.isReversed === true
        ))) {
          throw new HttpsError("failed-precondition", "STOCK_LEDGER_CONTAINS_UNSUPPORTED_OR_REVERSED_MOVEMENTS");
        }

        let stockReversal;
        try {
          stockReversal = calculateStockReversal(stockMovements);
        } catch (error) {
          throw new HttpsError("failed-precondition", error.message || "INVALID_STOCK_LEDGER");
        }

        const inventoryRefs = stockReversal.map((entry) => ({
          ...entry,
          ref: db().collection("inventory").doc(`${branchId}_${entry.productId}`),
        }));
        const inventorySnaps = await Promise.all(
          inventoryRefs.map((entry) => transaction.get(entry.ref))
        );
        const inventoryEntries = inventoryRefs.map((entry, index) => {
          const snap = inventorySnaps[index];
          if (!snap.exists) throw new HttpsError("failed-precondition", `INVENTORY_ITEM_NOT_FOUND:${entry.productId}`);
          const before = asNumber(snap.data()?.quantity, NaN);
          if (!Number.isFinite(before) || before < 0) {
            throw new HttpsError("failed-precondition", `INVALID_INVENTORY_QUANTITY:${entry.productId}`);
          }
          const after = before + entry.delta;
          if (after < -0.000001) {
            throw new HttpsError("failed-precondition", `INSUFFICIENT_STOCK_TO_REVERSE:${entry.productId}`);
          }
          return { ...entry, before, after: Math.max(0, after) };
        });

        const saleFinancialRef = db().collection("saleFinancials").doc(invoiceId);
        const saleFinancialSnap = await transaction.get(saleFinancialRef);
        const returnFinancialRefs = returnRows.map((row) => ({
          id: row.id,
          ref: db().collection("returnFinancials").doc(row.id),
        }));
        const returnFinancialSnaps = await Promise.all(
          returnFinancialRefs.map((entry) => transaction.get(entry.ref))
        );
        const returnedItemCostRefs = returnedItems.map((entry) => ({
          id: entry.id,
          ref: db().collection("returnedItemCosts").doc(entry.id),
        }));
        const returnedItemCostSnaps = await Promise.all(
          returnedItemCostRefs.map((entry) => transaction.get(entry.ref))
        );
        const stockFinancialRefs = stockMovements.map((movement) => ({
          id: movement.id,
          ref: db().collection("stockFinancials").doc(movement.id),
        }));
        const stockFinancialSnaps = await Promise.all(
          stockFinancialRefs.map((entry) => transaction.get(entry.ref))
        );

        const businessDates = new Set([operationBusinessDate]);
        if (invoice.businessDate) businessDates.add(String(invoice.businessDate));
        else businessDates.add(getBusinessDateKey(invoice.saleDate?.toDate?.() || invoice.createdAt?.toDate?.() || new Date()));
        for (const row of returnRows) {
          if (row.businessDate) businessDates.add(String(row.businessDate));
          else businessDates.add(operationBusinessDate);
        }
        await assertBusinessDatesOpenInTransaction(
          transaction,
          db(),
          branchId,
          [...businessDates]
        );

        const now = FieldValue.serverTimestamp();
        const reversalId = reversalRef.id;
        const reversalStockRows = inventoryEntries.map((entry) => {
          const ref = db().collection("stock").doc();
          return {
            ref,
            data: {
              productId: entry.productId,
              productName: entry.productName,
              quantity: Math.abs(entry.delta),
              before: entry.before,
              after: entry.after,
              type: "reversal",
              direction: entry.delta > 0 ? "IN" : "OUT",
              movementType: "TRANSACTION_REVERSAL",
              movementSource: "TRANSACTION_REVERSAL",
              source: "TRANSACTION_REVERSAL",
              productType: entry.productType,
              unit: entry.unit,
              branchId,
              branchName: invoice.branchName || "",
              invoiceDocId: invoiceId,
              invoiceId: invoice.invoiceNumber || invoiceId,
              transactionReversalId: reversalId,
              reversesStockMovementIds: entry.movementIds.filter(Boolean),
              isReversalMovement: true,
              excludeFromConsumption: true,
              employeeId: uid,
              employeeName: caller.name || caller.displayName || caller.email || "",
              businessDate: operationBusinessDate,
              createdAt: now,
            },
          };
        });

        const maxWrites =
          inventoryEntries.length +
          reversalStockRows.length * 2 +
          stockMovements.length +
          returnedItems.length +
          returnRows.length +
          returnFinancialRefs.length +
          returnedItemCostRefs.length +
          stockFinancialRefs.length +
          (saleFinancialSnap.exists ? 1 : 0) +
          (customerSnap?.exists ? 1 : 0) + 2;
        if (maxWrites > 450) {
          throw new HttpsError("failed-precondition", "TRANSACTION_TOO_LARGE_TO_REVERSE_SAFELY");
        }

        // No writes have occurred before this point. Commit every reversal effect
        // atomically so an inventory or financial failure leaves the source intact.
        for (const entry of inventoryEntries) {
          transaction.update(entry.ref, {
            quantity: entry.after,
            updatedAt: now,
          });
        }

        for (const movement of stockSnap.docs) {
          transaction.update(movement.ref, {
            status: "reversed",
            isReversed: true,
            transactionReversalId: reversalId,
            reversedAt: now,
            reversedBy: uid,
          });
        }

        for (const row of reversalStockRows) {
          transaction.set(row.ref, row.data);
          transaction.set(db().collection("stockFinancials").doc(row.ref.id), {
            stockLogId: row.ref.id,
            branchId,
            invoiceDocId: invoiceId,
            invoiceNumber: invoice.invoiceNumber || invoiceId,
            unitCost: 0,
            totalCost: 0,
            transactionReversalId: reversalId,
            createdAt: now,
            version: 1,
          });
        }

        for (const entry of returnedItems) {
          transaction.update(entry.ref, {
            status: "reversed",
            isReversed: true,
            transactionReversalId: reversalId,
            reversedAt: now,
            reversedBy: uid,
          });
        }

        for (const row of returnRows) {
          transaction.update(row.ref, {
            status: "reversed",
            isReversed: true,
            transactionReversalId: reversalId,
            reversedAt: now,
            reversedBy: uid,
            reversalReason: reason,
          });
        }

        if (saleFinancialSnap.exists) {
          transaction.update(saleFinancialRef, {
            status: "reversed",
            isReversed: true,
            transactionReversalId: reversalId,
            reversedAt: now,
            reversedBy: uid,
          });
        }

        returnFinancialRefs.forEach((entry, index) => {
          if (returnFinancialSnaps[index].exists) {
            transaction.update(entry.ref, {
              status: "reversed",
              isReversed: true,
              transactionReversalId: reversalId,
              reversedAt: now,
              reversedBy: uid,
            });
          }
        });

        returnedItemCostRefs.forEach((entry, index) => {
          if (returnedItemCostSnaps[index].exists) {
            transaction.update(entry.ref, {
              status: "reversed",
              isReversed: true,
              transactionReversalId: reversalId,
              reversedAt: now,
              reversedBy: uid,
            });
          }
        });

        stockFinancialRefs.forEach((entry, index) => {
          if (stockFinancialSnaps[index].exists) {
            transaction.update(entry.ref, {
              status: "reversed",
              isReversed: true,
              transactionReversalId: reversalId,
              reversedAt: now,
              reversedBy: uid,
            });
          }
        });

        const originalPayments = Array.isArray(invoice.payments) ? invoice.payments : [];
        const resetPayments = originalPayments.map((payment) => ({
          ...payment,
          refundedAmount: 0,
          refundedGrossAmount: 0,
          refundedDiscountAmount: 0,
          refundedQty: 0,
          refundedMl: 0,
        }));

        transaction.update(saleRef, {
          status: "cancelled",
          transactionReversed: true,
          transactionReversalId: reversalId,
          reversedAt: now,
          reversedBy: uid,
          reversedByName: caller.name || caller.displayName || caller.email || "",
          cancelledAt: now,
          cancelledBy: uid,
          cancelledByName: caller.name || caller.displayName || caller.email || "",
          cancelReason: reason,
          hasRefund: false,
          refundedQty: 0,
          refundedMl: 0,
          refundedAmount: 0,
          refundedGrossAmount: 0,
          refundedDiscountAmount: 0,
          returnedTotal: 0,
          newTotal: 0,
          payments: resetPayments,
          lastRefundDate: null,
          lastRefundBy: null,
          lastRefundByName: null,
        });

        let customerStatsReversed = false;
        if (customerRef && customerSnap?.exists) {
          const customer = customerSnap.data() || {};
          const currentTotalRefunded = asNumber(customer.totalRefunded, 0);
          if (currentTotalRefunded + 0.01 < refundTotal) {
            throw new HttpsError("failed-precondition", "CUSTOMER_REFUNDED_TOTAL_DOES_NOT_RECONCILE");
          }
          const activeCustomerSales = (customerSalesSnap?.docs || [])
            .filter((doc) => doc.id !== invoiceId)
            .map((doc) => ({ ...doc.data(), id: doc.id }))
            .filter((sale) => !["cancelled", "canceled", "void", "deleted"].includes(String(sale.status || "").toLowerCase()))
            .sort((a, b) => {
              const time = (value) => {
                if (value?.toMillis) return value.toMillis();
                if (value?.seconds) return value.seconds * 1000;
                const parsed = new Date(value || 0).getTime();
                return Number.isFinite(parsed) ? parsed : 0;
              };
              return time(b.saleDate || b.createdAt) - time(a.saleDate || a.createdAt);
            });
          transaction.update(customerRef, {
            totalRefunded: roundMoney(Math.max(0, currentTotalRefunded - refundTotal)),
            ordersCount: Math.max(0, asNumber(customer.ordersCount, 0) - 1),
            lastPurchase: activeCustomerSales[0]
              ? (activeCustomerSales[0].saleDate || activeCustomerSales[0].createdAt || null)
              : null,
          });
          customerStatsReversed = true;
        }

        transaction.create(reversalRef, {
          reversalId,
          sourceType: "sale_with_full_refund",
          sourceInvoiceId: invoiceId,
          sourceInvoiceNumber: invoice.invoiceNumber || invoiceId,
          branchId,
          branchName: invoice.branchName || "",
          businessDate: operationBusinessDate,
          sourceBusinessDate: invoice.businessDate || null,
          refundIds: returnRows.map((row) => row.id),
          returnedItemIds,
          stockMovementIds: stockMovements.map((movement) => movement.id),
          reversalStockMovementIds: reversalStockRows.map((row) => row.ref.id),
          inventoryChanges: inventoryEntries.map((entry) => ({
            productId: entry.productId,
            productName: entry.productName,
            unit: entry.unit,
            before: entry.before,
            after: entry.after,
            delta: entry.delta,
          })),
          reversedSaleAmount: asNumber(invoice.total),
          reversedRefundAmount: refundTotal,
          customerStatsReversed,
          reason,
          performedBy: uid,
          performedByName: caller.name || caller.displayName || caller.email || "",
          status: "completed",
          createdAt: now,
        });

        return {
          branchId,
          branchName: invoice.branchName || "",
          invoiceNumber: invoice.invoiceNumber || invoiceId,
          refundTotal,
          returnedItemsCount: returnedItems.length,
          inventoryChanges: inventoryEntries.map((entry) => ({
            productId: entry.productId,
            productName: entry.productName,
            unit: entry.unit,
            before: entry.before,
            after: entry.after,
            delta: entry.delta,
          })),
          customerStatsReversed,
        };
      });

      return {
        success: true,
        branchId: result.branchId,
        branchName: result.branchName,
        targetId: invoiceId,
        targetName: result.invoiceNumber,
        before: { status: "completed", refundAmount: result.refundTotal },
        after: { status: "cancelled", transactionReversed: true, refundAmount: 0 },
        reversal: {
          refundAmountReversed: result.refundTotal,
          returnedItemsRemoved: result.returnedItemsCount,
          inventoryChanges: result.inventoryChanges,
        },
        logDetails: {
          invoiceNumber: result.invoiceNumber,
          refundAmountReversed: result.refundTotal,
          returnedItemsRemoved: result.returnedItemsCount,
          customerStatsReversed: result.customerStatsReversed,
          reason,
        },
      };
    }
  )
);


function getOilCompositionKey(item) {
  const type = String(item.containerType || item.container || "").toLowerCase().trim();
  if (type === "oil") return "";
  let components = Array.isArray(item.oilComponents) && item.oilComponents.length ? item.oilComponents : null;
  if (!components) {
    const oilQty = asNumber(item.oilQty ?? item.oilQtyML ?? item.originalOilQty);
    const oilId = item.oilId || item.id || item.productId;
    components = oilId && oilQty > 0 ? [{ oilId, quantityML: oilQty }] : [];
  }
  return components.map((component) => {
    const oilId = component.oilId || component.id || component.productId || "";
    const quantity = asNumber(component.quantityML ?? component.oilQty);
    return { oilId: String(oilId).trim(), quantity };
  }).filter((component) => component.oilId && component.quantity > 0)
    .map((component) => `${component.oilId}:${component.quantity}`)
    .sort().join("|");
}

function getItemKey(item) {
  return [
    item.productId || item.id || "",
    String(item.containerType || item.container || "").toLowerCase().trim(),
    item.size || "",
  ].join("_") + `_${getOilCompositionKey(item)}`;
}

function getInvoiceGrossTotal(invoice) {
  const explicit = [invoice.subtotal, invoice.subTotal, invoice.itemsSubtotal, invoice.totalBeforeDiscount, invoice.grossTotal]
    .map((value) => Number(value)).find((value) => Number.isFinite(value) && value > 0);
  if (explicit !== undefined) return roundMoney(explicit);
  return roundMoney((invoice.items || []).reduce((sum, item) => {
    const isOil = String(item.containerType || "").toLowerCase() === "oil";
    return sum + asNumber(item.price) * (isOil ? 1 : asNumber(item.qty));
  }, 0));
}

function getInvoiceItemDiscountTotal(invoice, items = invoice?.items) {
  const stored = invoice?.itemDiscountTotal === undefined ? NaN : Number(invoice.itemDiscountTotal);
  if (Number.isFinite(stored) && stored >= 0) return roundMoney(stored);
  return roundMoney((Array.isArray(items) ? items : []).reduce((sum, item) => {
    const isOil = String(item?.containerType || item?.container || "").toLowerCase().trim() === "oil";
    const quantity = isOil ? 1 : Math.max(1, asNumber(item?.qty, 1));
    return sum + Math.max(0, asNumber(item?.unitDiscount)) * quantity;
  }, 0));
}

function getInvoiceDiscount(invoice, grossTotal, itemDiscountTotal = 0) {
  if (invoice?.invoiceDiscount !== undefined && invoice?.invoiceDiscount !== null) {
    const explicitInvoiceDiscount = Math.max(0, asNumber(invoice.invoiceDiscount));
    return roundMoney(Math.min(Math.max(0, grossTotal - itemDiscountTotal), explicitInvoiceDiscount));
  }
  const discountType = String(invoice.discountType || invoice.discount?.type || "").toLowerCase();
  const isPercentage = discountType.includes("percent") || discountType.includes("نسبة");
  const discountObject = invoice.discount && typeof invoice.discount === "object" ? invoice.discount : null;
  const percentage = [
    invoice.discountPercentage, invoice.discountPercent,
    isPercentage ? invoice.discountValue : undefined,
    isPercentage ? invoice.discount : undefined,
    discountObject?.percentage, discountObject?.percent,
    isPercentage ? discountObject?.value : undefined,
  ].map((value) => value === undefined ? NaN : Number(value)).find((value) => Number.isFinite(value) && value > 0);
  if (percentage !== undefined) return roundMoney(Math.min(grossTotal, grossTotal * percentage / 100));

  const amount = [
    invoice.discountAmount, invoice.totalDiscount, invoice.discountTotal,
    discountObject?.amount,
    !isPercentage ? discountObject?.value : undefined,
    !isPercentage && (typeof invoice.discount === "number" || typeof invoice.discount === "string") ? invoice.discount : undefined,
    !isPercentage ? invoice.discountValue : undefined,
  ].map((value) => value === undefined ? NaN : Number(value)).find((value) => Number.isFinite(value) && value > 0);
  if (amount !== undefined) return roundMoney(Math.min(grossTotal, amount));

  const storedTotal = [invoice.total, invoice.finalTotal, invoice.netTotal]
    .map((value) => value === undefined ? NaN : Number(value))
    .find((value) => Number.isFinite(value) && value >= 0);
  return storedTotal !== undefined && grossTotal > storedTotal ? roundMoney(grossTotal - storedTotal) : 0;
}

function getRefundGrossAmount(refundQty, originalItem) {
  const isOil = String(originalItem.containerType || "").toLowerCase() === "oil";
  if (isOil) {
    const originalMl = asNumber(originalItem.selectedMl ?? (asNumber(originalItem.oilQty) * asNumber(originalItem.qty)));
    const linePrice = asNumber(originalItem.price);
    return originalMl > 0 ? roundMoney((linePrice / originalMl) * refundQty) : 0;
  }
  return roundMoney(asNumber(originalItem.price) * refundQty);
}

exports.partialRefund = onCall(
  withLog(
    { action: "PARTIAL_REFUND", module: "Sales", severity: "warning" },
    async (request) => {
      const { uid, caller } = await requireRoles(request, MANAGEMENT_ROLES);
      const invoiceId = requiredString(request.data?.invoiceId, "invoice ID", 150);
      if (invoiceId.includes("/")) throw new HttpsError("invalid-argument", "Invalid invoice ID");
      const refundBusinessDate = getBusinessDateKey(new Date());
      const refundPaymentMethod = String(request.data?.refundPaymentMethod || "cash").toLowerCase();
      if (!PAYMENT_METHODS.has(refundPaymentMethod)) throw new HttpsError("invalid-argument", "Invalid refund payment method");
      const requestedItems = request.data?.items;
      if (!Array.isArray(requestedItems) || requestedItems.length === 0 || requestedItems.length > 100) {
        throw new HttpsError("invalid-argument", "Refund items are required");
      }
      const requested = new Map();
      for (const line of requestedItems) {
        const key = requiredString(line?.key, "refund item key", 500);
        const quantity = asNumber(line?.refundQty, NaN);
        if (!Number.isFinite(quantity) || quantity <= 0 || requested.has(key)) {
          throw new HttpsError("invalid-argument", "Invalid or duplicate refund quantity");
        }
        requested.set(key, quantity);
      }

      const saleRef = db().collection("sales").doc(invoiceId);
      const result = await db().runTransaction(async (transaction) => {
        const saleSnap = await transaction.get(saleRef);
        if (!saleSnap.exists) throw new HttpsError("not-found", "Invoice not found");
        const invoice = saleSnap.data() || {};
        const branchId = invoice.branchId;
        validateConcreteBranch(branchId);
        assertBranchAccess(caller, branchId);
        if (invoice.status === "cancelled") throw new HttpsError("failed-precondition", "Invoice is cancelled");
        const publicInvoiceItems = Array.isArray(invoice.items) ? invoice.items : [];
        if (!publicInvoiceItems.length) throw new HttpsError("failed-precondition", "Invoice items are missing");
        const saleFinancialRef = db().collection("saleFinancials").doc(invoiceId);
        const saleFinancialSnap = await transaction.get(saleFinancialRef);
        const privateInvoiceItems = saleFinancialSnap.exists && Array.isArray(saleFinancialSnap.data()?.items)
          ? saleFinancialSnap.data().items
          : [];
        const invoiceItems = publicInvoiceItems.map((item, index) => {
          const financial = privateInvoiceItems[index] || {};
          return {
            ...item,
            oilCostPerML: asNumber(financial.oilCostPerML, asNumber(item.oilCostPerML)),
            oilCost: asNumber(financial.oilCost, asNumber(item.oilCost)),
            containerCost: asNumber(financial.containerCost, asNumber(item.containerCost)),
            overheadCost: asNumber(financial.overheadCost, asNumber(item.overheadCost)),
            unitCost: asNumber(financial.unitCost, asNumber(item.unitCost)),
            profit: asNumber(financial.profit, asNumber(item.profit)),
            margin: asNumber(financial.margin, asNumber(item.margin)),
            oilComponents: Array.isArray(financial.oilComponents) && financial.oilComponents.length
              ? financial.oilComponents
              : (Array.isArray(item.oilComponents) ? item.oilComponents : []),
          };
        });

        const returnsQuery = db().collection("returns")
          .where("invoiceDocId", "==", invoiceId)
          .where("branchId", "==", branchId);
        const returnsSnap = await transaction.get(returnsQuery);
        const previousReturns = returnsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

        const lines = [];
        for (const [key, refundQty] of requested.entries()) {
          const originalItem = invoiceItems.find((item) => getItemKey(item) === key);
          if (!originalItem) throw new HttpsError("invalid-argument", "Refund item does not belong to this invoice");
          const isOil = String(originalItem.containerType || "").toLowerCase() === "oil";
          if (!isOil && !Number.isInteger(refundQty)) throw new HttpsError("invalid-argument", "Product refund quantity must be a whole number");
          const alreadyRefunded = previousReturns.filter((record) => getItemKey(record) === key)
            .reduce((sum, record) => sum + asNumber(record.quantity), 0);
          const originalQuantity = isOil
            ? asNumber(originalItem.selectedMl ?? (asNumber(originalItem.oilQty) * asNumber(originalItem.qty)))
            : asNumber(originalItem.qty);
          const maxAllowed = Math.max(0, originalQuantity - alreadyRefunded);
          if (refundQty > maxAllowed + 0.000001) {
            throw new HttpsError("failed-precondition", `Maximum refundable quantity exceeded. Available ${maxAllowed}`);
          }
          lines.push({ key, refundQty, originalItem, isOil });
        }

        const invoiceGrossTotal = getInvoiceGrossTotal(invoice);
        const invoiceItemDiscountTotal = getInvoiceItemDiscountTotal(invoice, invoiceItems);
        const invoiceDiscount = getInvoiceDiscount(invoice, invoiceGrossTotal, invoiceItemDiscountTotal);
        const storedInvoiceTotal = [invoice.total, invoice.finalTotal, invoice.netTotal]
          .map((value) => value === undefined ? NaN : Number(value))
          .find((value) => Number.isFinite(value) && value >= 0);
        const calculatedNetTotal = Math.max(0, invoiceGrossTotal - invoiceItemDiscountTotal - invoiceDiscount);
        const invoiceNetTotal = roundMoney(
          storedInvoiceTotal !== undefined && !(invoiceDiscount > 0 && storedInvoiceTotal >= invoiceGrossTotal)
            ? storedInvoiceTotal
            : calculatedNetTotal
        );
        const previousRefundedAmount = roundMoney(invoice.refundedAmount ?? invoice.returnedTotal ?? 0);
        const grossRefundAmountNow = roundMoney(lines.reduce((sum, line) => sum + getRefundGrossAmount(line.refundQty, line.originalItem), 0));
        const refundedQtyNow = lines.reduce((sum, line) => sum + (line.isOil ? 0 : line.refundQty), 0);
        const refundedMlNow = lines.reduce((sum, line) => sum + (line.isOil ? line.refundQty : 0), 0);
        const totalProducts = invoiceItems.filter((item) => String(item.containerType || "").toLowerCase() !== "oil")
          .reduce((sum, item) => sum + asNumber(item.qty), 0);
        const totalMl = invoiceItems.filter((item) => String(item.containerType || "").toLowerCase() === "oil")
          .reduce((sum, item) => sum + asNumber(item.selectedMl ?? (asNumber(item.oilQty) * asNumber(item.qty))), 0);
        const fullRefundAfterThisOperation =
          (totalProducts === 0 || asNumber(invoice.refundedQty) + refundedQtyNow >= totalProducts) &&
          (totalMl === 0 || asNumber(invoice.refundedMl) + refundedMlNow >= totalMl);
        const remainingRefundableAmount = Math.max(0, invoiceNetTotal - previousRefundedAmount);
        const refundBreakdown = calculateRefundLineBreakdown(
          lines.map((line) => ({
            ...line,
            grossAmount: getRefundGrossAmount(line.refundQty, line.originalItem),
          })),
          {
            invoiceSubtotal: invoiceGrossTotal,
            itemDiscountTotal: invoiceItemDiscountTotal,
            invoiceDiscount,
          }
        );
        const proportionalRefundAmount = refundBreakdown.proportionalRefundAmount;
        const refundAmountNow = roundMoney(Math.min(
          remainingRefundableAmount,
          fullRefundAfterThisOperation ? remainingRefundableAmount : proportionalRefundAmount
        ));
        const newReturnedTotal = roundMoney(previousRefundedAmount + refundAmountNow);
        const newNetTotal = roundMoney(Math.max(0, invoiceNetTotal - newReturnedTotal));

        const inventoryMap = new Map();
        for (const line of lines) {
          const type = String(line.originalItem.containerType || "").toLowerCase().trim();
          const isReady = READY_TYPES.has(type);
          if (!line.isOil && !isReady) continue;
          const productId = line.isOil
            ? line.originalItem.oilId || line.originalItem.id
            : line.originalItem.productId || line.originalItem.id;
          if (!productId || String(productId).includes("/") || String(productId).length > 1200) throw new HttpsError("failed-precondition", "Refund item inventory ID is missing or invalid");
          const inventoryRef = db().collection("inventory").doc(`${branchId}_${productId}`);
          inventoryMap.set(String(productId), { ref: inventoryRef, productId: String(productId), quantity: line.refundQty, productName: line.originalItem.name || "المنتج", unit: line.isOil ? "ML" : "PCS", productType: line.isOil ? "RAW_OIL" : "READY_PRODUCT" });
        }

        const customerRef = invoice.customerId ? db().collection("customers").doc(invoice.customerId) : null;
        const inventoryEntries = [];
        for (const item of inventoryMap.values()) {
          const snap = await transaction.get(item.ref);
          if (!snap.exists) throw new HttpsError("failed-precondition", "Inventory item for refund not found");
          const before = asNumber(snap.data()?.quantity, NaN);
          if (!Number.isFinite(before) || before < 0) throw new HttpsError("failed-precondition", "Invalid inventory quantity");
          inventoryEntries.push({ ...item, before, after: before + item.quantity });
        }
        const customerSnap = customerRef ? await transaction.get(customerRef) : null;
        await assertBusinessDatesOpenInTransaction(
          transaction,
          db(),
          branchId,
          getBusinessDatesForMutation({
            mutationType: "partialRefund",
            sourceRecord: invoice,
            operationBusinessDate: refundBusinessDate,
          })
        );

        // Allocate net refund after both discount layers; the final line absorbs
        // any rounding remainder so the saved return rows equal the refund total.
        let allocated = 0;
        const refundLines = refundBreakdown.lines.map((line, index) => {
          const amount = index === refundBreakdown.lines.length - 1
            ? roundMoney(refundAmountNow - allocated)
            : roundMoney(proportionalRefundAmount > 0
              ? refundAmountNow * (line.amount / proportionalRefundAmount)
              : 0);
          allocated = roundMoney(allocated + amount);
          return { ...line, amount };
        });

        const now = FieldValue.serverTimestamp();
        const refundBatchId = randomUUID();
        const stockRows = inventoryEntries.map((entry) => ({
          ref: db().collection("stock").doc(),
          data: {
            productId: entry.productId,
            productName: entry.productName,
            quantity: entry.quantity,
            before: entry.before,
            after: entry.after,
            type: "refund",
            direction: "IN",
            movementType: "REFUND",
            movementSource: "REFUND",
            source: "REFUND",
            productType: entry.productType,
            unit: entry.unit,
            branchId,
            branchName: invoice.branchName || "",
            invoiceDocId: invoiceId,
            invoiceId: invoice.invoiceNumber || "",
            returnId: refundBatchId,
            employeeId: uid,
            employeeName: caller.name || caller.displayName || caller.email || "",
            businessDate: refundBusinessDate,
            createdAt: now,
          },
        }));

        const returnWrites = [];
        const returnFinancialWrites = [];
        const returnedItemCostWrites = [];
        for (const line of refundLines) {
          const item = line.originalItem;
          const type = String(item.containerType || "").toLowerCase().trim();
          const isOil = type === "oil";
          const isReady = READY_TYPES.has(type);
          const returnRef = db().collection("returns").doc();
          const returnedRefs = [];
          const originalOilComponents = Array.isArray(item.oilComponents) && item.oilComponents.length
            ? item.oilComponents.map((component) => ({
                oilId: component.oilId || component.id || null,
                oilName: component.oilName || "",
                oilCategory: component.oilCategory || "",
                quantityML: asNumber(component.quantityML ?? component.oilQty),
                costPerML: asNumber(component.costPerML),
                cost: asNumber(component.cost),
              }))
            : asNumber(item.oilQty) > 0
              ? [{
                  oilId: item.oilId || item.id || null,
                  oilName: item.oilName || item.name || "",
                  oilCategory: item.oilCategory || "",
                  quantityML: asNumber(item.oilQty),
                  costPerML: asNumber(item.oilCostPerML),
                  cost: asNumber(item.oilCost),
                }]
              : [];

          if (!isOil && !isReady) {
            if (line.refundQty > 100) throw new HttpsError("invalid-argument", "Too many returned units in one operation");
            for (let index = 0; index < line.refundQty; index += 1) {
              const returnedRef = db().collection("returned_items").doc();
              returnedRefs.push(returnedRef.id);
              returnWrites.push({
                ref: returnedRef,
                data: {
                  productId: item.productId || item.id,
                  name: item.name || "",
                  oilComponents: toPublicReturnRecord({ oilComponents: originalOilComponents }).oilComponents,
                  quantity: 1,
                  branchId,
                  price: asNumber(item.price),
                  containerId: item.containerId || null,
                  invoiceId: invoice.invoiceNumber || "",
                  invoiceDocId: invoiceId,
                  containerName: item.containerName || item.sizeLabel || `${item.containerType || ""} ${item.size || ""}`.trim(),
                  containerType: item.containerType || "",
                  size: item.size || "",
                  status: "available",
                  returnId: returnRef.id,
                  createdAt: now,
                },
              });
              returnedItemCostWrites.push({
                ref: db().collection("returnedItemCosts").doc(returnedRef.id),
                data: {
                  branchId,
                  ...toPrivateReturnedItemCost({
                  unitCost: item.unitCost,
                  oilCost: item.oilCost,
                  oilCostPerML: item.oilCostPerML,
                  containerCost: item.containerCost,
                  oilComponents: originalOilComponents,
                  }),
                },
              });
            }
          }

          returnWrites.push({
            ref: returnRef,
            data: {
              invoiceId: invoice.invoiceNumber || "",
              invoiceDocId: invoiceId,
              sourceLineId: item.saleLineId || null,
              sourceItemIndex: invoiceItems.indexOf(item),
              productId: item.productId || item.id,
              productName: item.name || "",
              productType: item.type || "unknown",
              category: item.category || "",
              size: item.size || "",
              unit: String(item.size || "").toLowerCase().includes("ml") ? "ml" : "",
              quantity: line.refundQty,
              amount: line.amount,
              price: line.amount,
              priceBasis: "line_total",
              grossPrice: line.grossAmount,
              discountShare: roundMoney(line.grossAmount - line.amount),
              pricePerMl: asNumber(item.pricePerMl),
              type: "refund",
              status: "returned",
              branchId,
              branchName: invoice.branchName || "",
              businessDate: refundBusinessDate,
              employeeId: invoice.employeeId || null,
              employeeName: invoice.employeeName || "",
              originalOilQty: asNumber(item.oilQty),
              oilComponents: toPublicReturnRecord({ oilComponents: originalOilComponents }).oilComponents,
              originalQty: asNumber(item.qty, 1),
              container: String(item.containerType || "").toUpperCase(),
              containerName: item.containerName || item.sizeLabel || [item.containerType, item.size].filter(Boolean).join(" • "),
              returnedItemIds: returnedRefs,
              returnId: refundBatchId,
              performedBy: uid,
              performedByName: caller.name || caller.displayName || caller.email || "",
              refundPaymentMethod,
              refundDate: now,
              originalSaleDate: invoice.saleDate || invoice.createdAt || null,
              createdAt: now,
            },
          });
          returnFinancialWrites.push({
            ref: db().collection("returnFinancials").doc(returnRef.id),
            data: {
              returnId: returnRef.id,
              branchId,
              invoiceDocId: invoiceId,
              oilComponents: originalOilComponents,
              createdAt: now,
            },
          });
        }

        if (returnWrites.length + returnFinancialWrites.length + returnedItemCostWrites.length + stockRows.length + inventoryEntries.length + 3 > 450) {
          throw new HttpsError("invalid-argument", "This refund creates too many records. Split it into smaller operations.");
        }

        // All reads are complete. Commit all refund side effects atomically.
        for (const entry of inventoryEntries) transaction.update(entry.ref, { quantity: entry.after, updatedAt: now });
        for (const row of stockRows) transaction.set(row.ref, row.data);
        for (const row of returnWrites) transaction.set(row.ref, row.data);
        for (const row of returnFinancialWrites) transaction.set(row.ref, row.data);
        for (const row of returnedItemCostWrites) transaction.set(row.ref, row.data);
        transaction.update(saleRef, {
          hasRefund: true,
          refundedQty: asNumber(invoice.refundedQty) + refundedQtyNow,
          refundedMl: asNumber(invoice.refundedMl) + refundedMlNow,
          refundedAmount: newReturnedTotal,
          refundedGrossAmount: roundMoney(asNumber(invoice.refundedGrossAmount) + grossRefundAmountNow),
          refundedDiscountAmount: roundMoney(asNumber(invoice.refundedDiscountAmount) + (grossRefundAmountNow - refundAmountNow)),
          returnedTotal: newReturnedTotal,
          newTotal: newNetTotal,
          lastRefundDate: now,
          lastRefundBy: uid,
          lastRefundByName: caller.name || caller.displayName || caller.email || "",
        });
        if (customerRef && customerSnap?.exists && refundAmountNow > 0) {
          const customer = customerSnap.data() || {};
          transaction.update(customerRef, {
            totalSpent: Math.max(0, roundMoney(asNumber(customer.totalSpent) - refundAmountNow)),
            totalRefunded: roundMoney(asNumber(customer.totalRefunded) + refundAmountNow),
          });
        }

        return {
          branchId,
          branchName: invoice.branchName || "",
          invoiceNumber: invoice.invoiceNumber || invoiceId,
          refundAmount: refundAmountNow,
          grossRefundAmount: grossRefundAmountNow,
          previousRefundedAmount,
          returnedTotal: newReturnedTotal,
          newTotal: newNetTotal,
          refundedQty: asNumber(invoice.refundedQty) + refundedQtyNow,
          refundedMl: asNumber(invoice.refundedMl) + refundedMlNow,
          refundedGrossAmount: roundMoney(asNumber(invoice.refundedGrossAmount) + grossRefundAmountNow),
          refundedDiscountAmount: roundMoney(asNumber(invoice.refundedDiscountAmount) + grossRefundAmountNow - refundAmountNow),
          fullRefund: fullRefundAfterThisOperation,
          itemCount: lines.length,
          customerUpdated: Boolean(customerRef && customerSnap?.exists && refundAmountNow > 0),
          allocatedDiscount: roundMoney(grossRefundAmountNow - refundAmountNow),
          itemDiscountShare: refundBreakdown.itemDiscountShareTotal,
          invoiceDiscountShare: refundBreakdown.invoiceDiscountShareTotal,
          invoiceDiscount,
          refundedItems: refundLines.map((line) => ({ name: line.originalItem.name || "", qty: line.refundQty })),
        };
      });

      return {
        success: true,
        branchId: result.branchId,
        branchName: result.branchName,
        targetId: invoiceId,
        targetName: result.invoiceNumber,
        before: {
          refundedAmount: result.previousRefundedAmount,
        },
        after: {
          refundedAmount: result.returnedTotal,
          newTotal: result.newTotal,
          refundedQty: result.refundedQty,
          refundedMl: result.refundedMl,
        },
        refund: {
          refundAmount: result.refundAmount,
          grossRefundAmount: result.grossRefundAmount,
          allocatedDiscount: result.allocatedDiscount,
          refundedAmount: result.returnedTotal,
          newTotal: result.newTotal,
          refundedQty: result.refundedQty,
          refundedMl: result.refundedMl,
          refundedGrossAmount: result.refundedGrossAmount,
          refundedDiscountAmount: result.refundedDiscountAmount,
          fullRefund: result.fullRefund,
        },
        logDetails: {
          invoiceNumber: result.invoiceNumber,
          customerUpdated: result.customerUpdated,
          refundPaymentMethod,
          refundAmount: result.refundAmount,
          grossRefundAmount: result.grossRefundAmount,
          allocatedDiscount: result.allocatedDiscount,
          invoiceDiscount: result.invoiceDiscount,
          refundedItems: result.refundedItems,
        },
      };
    }
  )
);


/**
 * Atomic merchandise exchange. The returned side follows partialRefund's
 * inventory/returned_items policy; the replacement side follows createSale's
 * canonical catalog pricing and stock policy. Only the cash difference is a
 * cash movement. All monetary inputs are recomputed on the server.
 */
exports.exchangeInvoice = onCall(
  withLog(
    { action: "EXCHANGE_INVOICE", module: "Sales", severity: "warning" },
    async (request) => {
      const { uid, caller } = await requireRoles(request, MANAGEMENT_ROLES);
      const payload = request.data || {};
      const sourceInvoiceId = requiredString(payload.invoiceId || payload.sourceInvoiceId, "invoice ID", 150);
      if (sourceInvoiceId.includes("/")) throw new HttpsError("invalid-argument", "Invalid invoice ID");

      let requestId;
      try {
        requestId = validateExchangeRequestId(payload.requestId);
      } catch (error) {
        throw new HttpsError("invalid-argument", error.message || "A valid exchange request ID is required");
      }

      const requestedItems = payload.items;
      if (!Array.isArray(requestedItems) || requestedItems.length === 0 || requestedItems.length > 100) {
        throw new HttpsError("invalid-argument", "Select at least one item to exchange");
      }
      const requested = new Map();
      for (const line of requestedItems) {
        const lineId = typeof line?.lineId === "string" && line.lineId.trim()
          ? line.lineId.trim()
          : "";
        const itemIndex = Number.isInteger(line?.itemIndex) && line.itemIndex >= 0
          ? line.itemIndex
          : null;
        const key = lineId || (itemIndex !== null
          ? `index:${itemIndex}`
          : requiredString(line?.key, "exchange item key", 500));
        const quantity = asNumber(line?.returnQty ?? line?.exchangeQty, NaN);
        if (!Number.isFinite(quantity) || quantity <= 0 || requested.has(key)) {
          throw new HttpsError("invalid-argument", "Invalid or duplicate exchange quantity");
        }
        requested.set(key, { quantity, lineId, itemIndex });
      }

      const replacementInput = payload.cart;
      if (!Array.isArray(replacementInput) || replacementInput.length === 0 || replacementInput.length > MAX_CART_ITEMS) {
        throw new HttpsError("invalid-argument", "Replacement products are required");
      }

      const settlementMethod = String(payload.settlementMethod || "cash").trim().toLowerCase();
      if (!EXCHANGE_PAYMENT_METHODS.has(settlementMethod)) {
        throw new HttpsError("invalid-argument", "Exchange settlement method must be cash, visa, or instapay");
      }

      const requestHashInput = {
        sourceInvoiceId,
        items: Array.from(requested.entries()).map(([key, line]) => ({ key, ...line })),
        cart: replacementInput,
        employeeId: payload.employeeId || null,
        invoiceDiscount: payload.invoiceDiscount ?? payload.discount ?? 0,
      };
      const requestHash = createExchangeRequestHash({ ...requestHashInput, settlementMethod });
      const safeUid = Buffer.from(String(uid), "utf8").toString("base64url");
      const requestRef = db().collection("exchangeRequests").doc(`${safeUid}_${requestId}`);
      const existingRequestSnap = await requestRef.get();
      if (existingRequestSnap.exists) {
        const existingRequest = existingRequestSnap.data() || {};
        // Requests created before tender selection was introduced did not include
        // settlementMethod in their fingerprint. Preserve safe cash retries.
        const legacyCashRequestHash = settlementMethod === "cash"
          ? createExchangeRequestHash(requestHashInput)
          : null;
        const hashMatches = existingRequest.requestHash === requestHash ||
          (legacyCashRequestHash && existingRequest.requestHash === legacyCashRequestHash);
        if (existingRequest.sourceInvoiceId !== sourceInvoiceId || !hashMatches || !existingRequest.response) {
          throw new HttpsError("already-exists", "This exchange request ID has already been used");
        }
        return { ...existingRequest.response, replayed: true };
      }
      const sourceRef = db().collection("sales").doc(sourceInvoiceId);
      const sourcePreflightSnap = await sourceRef.get();
      if (!sourcePreflightSnap.exists) throw new HttpsError("not-found", "Invoice not found");
      const sourcePreflight = sourcePreflightSnap.data() || {};
      const branchId = sourcePreflight.branchId;
      validateConcreteBranch(branchId);
      assertBranchAccess(caller, branchId);
      if (["cancelled", "canceled"].includes(String(sourcePreflight.status || "").toLowerCase())) {
        throw new HttpsError("failed-precondition", "Cancelled invoices cannot be exchanged");
      }

      const branchPreflightSnap = await db().collection("branches").doc(branchId).get();
      if (!branchPreflightSnap.exists) throw new HttpsError("not-found", "Branch not found");
      const branchPreflightData = branchPreflightSnap.data() || {};
      if (
        branchPreflightData.archived === true ||
        branchPreflightData.isArchived === true ||
        ["disabled", "inactive", "archived"].includes(String(branchPreflightData.status || "").toLowerCase())
      ) {
        throw new HttpsError("failed-precondition", "Archived branches cannot process exchanges");
      }

      const employeeId = requiredString(payload.employeeId || sourcePreflight.employeeId, "employee ID", 150);
      const employeePreflight = (Array.isArray(branchPreflightData.employees) ? branchPreflightData.employees : [])
        .find((entry) => String(entry?.id || "") === employeeId);
      if (!employeePreflight || typeof employeePreflight.name !== "string" || !employeePreflight.name.trim()) {
        throw new HttpsError("failed-precondition", "Selected salesperson is not registered in this branch");
      }
      const employeeName = employeePreflight.name.trim();

      const rawReplacementCart = cleanSaleCart(replacementInput, employeeId, employeeName, caller);
      const returnedReplacementIds = new Set();
      for (const item of rawReplacementCart.filter((entry) => entry.isReturned)) {
        const returnedItemId = String(item.returnedItemId || "").trim();
        if (!returnedItemId || returnedItemId.includes("/") || returnedItemId.length > 1500 || returnedReplacementIds.has(returnedItemId)) {
          throw new HttpsError("invalid-argument", "Returned replacement item is missing or duplicated");
        }
        returnedReplacementIds.add(returnedItemId);
      }
      const catalog = await loadSaleCatalog(db(), rawReplacementCart);
      // Keep resale of an available returned blended item consistent with POS.
      // Its price and private cost snapshot come from its immutable return record,
      // never from client-provided cart values.
      for (const item of rawReplacementCart.filter((entry) => entry.isReturned)) {
        const returnedSnap = await db().collection("returned_items").doc(item.returnedItemId).get();
        if (!returnedSnap.exists) throw new HttpsError("not-found", "Returned replacement item not found");
        const returnedData = returnedSnap.data() || {};
        if (returnedData.status !== "available" || returnedData.branchId !== branchId) {
          throw new HttpsError("failed-precondition", "Returned replacement item is no longer available in this branch");
        }
        const returnedCostSnap = await db().collection("returnedItemCosts").doc(item.returnedItemId).get();
        const returnedCostData = returnedCostSnap.exists ? returnedCostSnap.data() || {} : {};
        const returnedPrice = asNumber(returnedData.price, NaN);
        if (!Number.isFinite(returnedPrice) || returnedPrice <= 0) {
          throw new HttpsError("failed-precondition", "Returned replacement item has no valid resale price");
        }
        item.price = returnedPrice;
        item.unitPrice = returnedPrice;
        item.name = String(returnedData.name || item.name || "");
        item.oilComponents = Array.isArray(returnedCostData.oilComponents)
          ? returnedCostData.oilComponents
          : (Array.isArray(returnedData.oilComponents) ? returnedData.oilComponents : item.oilComponents);
        item.unitCost = Math.max(0, asNumber(returnedCostData.unitCost));
        item.oilCost = Math.max(0, asNumber(returnedCostData.oilCost));
        item.containerCost = Math.max(0, asNumber(returnedCostData.containerCost));
        item.oilCostPerML = Math.max(0, asNumber(returnedCostData.oilCostPerML));
        item.profit = roundMoney(returnedPrice - item.unitCost);
        item.margin = returnedPrice > 0 ? Number(((item.profit / returnedPrice) * 100).toFixed(2)) : 0;
      }
      const pricedCart = applyCanonicalPricing(rawReplacementCart, catalog);
      const cleanedCart = pricedCart.map((item) => ({ ...item, saleLineId: randomUUID() }));

      const replacementSubtotal = roundMoney(cleanedCart.reduce((sum, item) => {
        const isOil = String(item.containerType || "").toLowerCase().trim() === "oil";
        return sum + (isOil
          ? asNumber(item.pricePerMl) * asNumber(item.selectedMl ?? item.oilQty)
          : asNumber(item.price) * asNumber(item.qty));
      }, 0));

      let replacementItemDiscountTotal;
      try {
        replacementItemDiscountTotal = calculateItemDiscountTotal(cleanedCart);
      } catch (error) {
        throw new HttpsError("invalid-argument", error.message || "Invalid per-piece discount");
      }
      const rawInvoiceDiscount = payload.invoiceDiscount ?? payload.discount ?? 0;
      const replacementInvoiceDiscount = asNumber(rawInvoiceDiscount, NaN);
      if (!Number.isFinite(replacementInvoiceDiscount) || replacementInvoiceDiscount < 0) {
        throw new HttpsError("invalid-argument", "Invalid replacement invoice discount");
      }
      assertDiscountPermission(caller, replacementInvoiceDiscount);
      let replacementTotal;
      try {
        replacementTotal = calculateInvoiceTotal(
          replacementSubtotal,
          replacementItemDiscountTotal,
          replacementInvoiceDiscount
        );
      } catch (error) {
        throw new HttpsError("invalid-argument", error.message || "Invalid replacement invoice discount");
      }
      const replacementTotals = {
        subtotal: roundMoney(replacementSubtotal),
        itemDiscountTotal: roundMoney(replacementItemDiscountTotal),
        invoiceDiscount: roundMoney(replacementInvoiceDiscount),
        discount: roundMoney(replacementItemDiscountTotal + replacementInvoiceDiscount),
        total: roundMoney(replacementTotal),
      };

      const replacementCost = roundMoney(cleanedCart.reduce(
        (sum, item) => sum + asNumber(item.unitCost) * asNumber(item.qty),
        0
      ));
      for (const item of cleanedCart) {
        const itemDiscount = Math.max(0, asNumber(item.unitDiscount));
        const netUnitPrice = Math.max(0, asNumber(item.price) - itemDiscount);
        item.profit = roundMoney(asNumber(item.profit) - itemDiscount);
        item.margin = netUnitPrice > 0
          ? Number(((item.profit / netUnitPrice) * 100).toFixed(2))
          : 0;
      }
      const replacementProfit = roundMoney(
        cleanedCart.reduce((sum, item) => sum + asNumber(item.profit) * asNumber(item.qty), 0)
          - replacementTotals.invoiceDiscount
      );
      const replacementMargin = replacementTotals.total > 0
        ? Number(((replacementProfit / replacementTotals.total) * 100).toFixed(2))
        : 0;
      const replacementQty = cleanedCart.reduce((sum, item) => sum + (
        String(item.containerType || "").toLowerCase().trim() === "oil"
          ? asNumber(item.selectedMl ?? item.oilQty)
          : asNumber(item.qty)
      ), 0);

      const replacementMovements = prepareStockMovements(cleanedCart);
      const replacementRequirements = buildSaleInventoryRequirements(cleanedCart, branchId);
      const exchangeId = randomUUID();
      const replacementInvoiceRef = db().collection("sales").doc();
      const replacementFinancialRef = db().collection("saleFinancials").doc(replacementInvoiceRef.id);
      const exchangeRef = db().collection("exchanges").doc(exchangeId);
      const counterRef = db().collection("counters").doc(branchId);
      const operationBusinessDate = getBusinessDateKey(new Date());

      const result = await db().runTransaction(async (transaction) => {
        const requestSnap = await transaction.get(requestRef);
        if (requestSnap.exists) {
          const existing = requestSnap.data() || {};
          if (existing.sourceInvoiceId !== sourceInvoiceId || existing.requestHash !== requestHash || !existing.response) {
            throw new HttpsError("already-exists", "This exchange request ID has already been used");
          }
          return { ...existing.response, replayed: true };
        }

        const [sourceSnap, branchSnap, counterSnap] = await Promise.all([
          transaction.get(sourceRef),
          transaction.get(db().collection("branches").doc(branchId)),
          transaction.get(counterRef),
        ]);
        if (!sourceSnap.exists) throw new HttpsError("not-found", "Invoice not found");
        const invoice = sourceSnap.data() || {};
        if (invoice.branchId !== branchId) throw new HttpsError("failed-precondition", "Invoice branch changed; reload and try again");
        if (["cancelled", "canceled"].includes(String(invoice.status || "").toLowerCase())) {
          throw new HttpsError("failed-precondition", "Cancelled invoices cannot be exchanged");
        }
        assertBranchAccess(caller, branchId);
        if (!branchSnap.exists) throw new HttpsError("not-found", "Branch not found");
        const branchData = branchSnap.data() || {};
        if (
          branchData.archived === true ||
          branchData.isArchived === true ||
          ["disabled", "inactive", "archived"].includes(String(branchData.status || "").toLowerCase())
        ) {
          throw new HttpsError("failed-precondition", "Archived branches cannot process exchanges");
        }
        if (!counterSnap.exists) throw new HttpsError("failed-precondition", "Invoice counter not found for this branch");
        const currentEmployee = (Array.isArray(branchData.employees) ? branchData.employees : [])
          .find((entry) => String(entry?.id || "") === employeeId);
        if (!currentEmployee || String(currentEmployee.name || "").trim() !== employeeName) {
          throw new HttpsError("failed-precondition", "Selected salesperson changed; reload and try again");
        }
        const sourceFinancialRef = db().collection("saleFinancials").doc(sourceInvoiceId);
        const sourceFinancialSnap = await transaction.get(sourceFinancialRef);
        const privateItems = sourceFinancialSnap.exists && Array.isArray(sourceFinancialSnap.data()?.items)
          ? sourceFinancialSnap.data().items
          : [];
        const publicItems = Array.isArray(invoice.items) ? invoice.items : [];
        if (!publicItems.length) throw new HttpsError("failed-precondition", "Invoice items are missing");
        const invoiceItems = publicItems.map((item, index) => {
          const financial = privateItems[index] || {};
          return {
            ...item,
            oilCostPerML: asNumber(financial.oilCostPerML, asNumber(item.oilCostPerML)),
            oilCost: asNumber(financial.oilCost, asNumber(item.oilCost)),
            containerCost: asNumber(financial.containerCost, asNumber(item.containerCost)),
            overheadCost: asNumber(financial.overheadCost, asNumber(item.overheadCost)),
            unitCost: asNumber(financial.unitCost, asNumber(item.unitCost)),
            profit: asNumber(financial.profit, asNumber(item.profit)),
            margin: asNumber(financial.margin, asNumber(item.margin)),
            oilComponents: Array.isArray(financial.oilComponents) && financial.oilComponents.length
              ? financial.oilComponents
              : (Array.isArray(item.oilComponents) ? item.oilComponents : []),
          };
        });

        const returnsQuery = db().collection("returns")
          .where("invoiceDocId", "==", sourceInvoiceId)
          .where("branchId", "==", branchId);
        const returnsSnap = await transaction.get(returnsQuery);
        const previousReturns = returnsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

        // Revalidate returned-item resale inside the exchange transaction.
        // The preflight read above determines canonical price/cost, but this
        // transactional read prevents the same returned item being sold twice
        // by concurrent POS/exchange requests and keeps the parent return status
        // synchronized with its sibling returned items.
        const returnedReplacementDocs = new Map();
        const replacementReturnRecords = new Map();
        for (const item of cleanedCart.filter((entry) => entry.isReturned)) {
          const returnedRef = db().collection("returned_items").doc(item.returnedItemId);
          const returnedSnap = await transaction.get(returnedRef);
          if (!returnedSnap.exists) {
            throw new HttpsError("not-found", "Returned replacement item not found");
          }
          const returnedData = returnedSnap.data() || {};
          if (returnedData.status !== "available") {
            throw new HttpsError("failed-precondition", "Returned replacement item is no longer available");
          }
          if (returnedData.branchId !== branchId) {
            throw new HttpsError("permission-denied", "Returned replacement item belongs to another branch");
          }
          returnedReplacementDocs.set(item.returnedItemId, { ref: returnedRef, data: returnedData });

          // Prefer the parent return ID stored on the returned-item document;
          // retain the cart value as a compatibility fallback for legacy rows.
          const returnRecordId = String(returnedData.returnId || item.returnId || "").trim();
          if (returnRecordId && !replacementReturnRecords.has(returnRecordId)) {
            if (returnRecordId.includes("/") || returnRecordId.length > 1500) {
              throw new HttpsError("failed-precondition", "Returned replacement item has an invalid return reference");
            }
            const returnRef = db().collection("returns").doc(returnRecordId);
            const returnSnap = await transaction.get(returnRef);
            if (!returnSnap.exists) {
              throw new HttpsError("not-found", "Original returned-item record not found");
            }
            replacementReturnRecords.set(returnRecordId, { ref: returnRef, data: returnSnap.data() || {} });
          }
        }
        for (const record of replacementReturnRecords.values()) {
          const siblingIds = Array.isArray(record.data.returnedItemIds) ? record.data.returnedItemIds : [];
          for (const siblingIdValue of siblingIds) {
            const siblingId = String(siblingIdValue || "").trim();
            if (!siblingId || returnedReplacementDocs.has(siblingId)) continue;
            if (siblingId.includes("/")) {
              throw new HttpsError("failed-precondition", "A returned item linked to this return has an invalid reference");
            }
            const siblingRef = db().collection("returned_items").doc(siblingId);
            const siblingSnap = await transaction.get(siblingRef);
            if (!siblingSnap.exists) {
              throw new HttpsError("failed-precondition", "A returned item linked to this return is missing");
            }
            returnedReplacementDocs.set(siblingId, { ref: siblingRef, data: siblingSnap.data() || {} });
          }
        }

        const lines = [];
        // Different client selectors (saleLineId vs legacy itemIndex) can point
        // to the same source row. Resolve first, then enforce uniqueness by the
        // canonical invoice array index so a row cannot be exchanged twice in
        // one request using two different selector formats.
        const selectedSourceItemIndexes = new Set();
        for (const [requestedKey, requestLine] of requested.entries()) {
          const matchingItems = requestLine.lineId
            ? invoiceItems.filter((item) => String(item.saleLineId || "") === requestLine.lineId)
            : requestLine.itemIndex !== null
              ? invoiceItems.filter((item, index) => index === requestLine.itemIndex)
              : invoiceItems.filter((item) => getItemKey(item) === requestedKey);
          if (matchingItems.length !== 1) {
            throw new HttpsError(
              "failed-precondition",
              matchingItems.length > 1
                ? "This invoice contains identical product lines that cannot be distinguished safely. Refresh the invoice and select a specific line."
                : "Selected exchange item does not belong to this invoice"
            );
          }
          const originalItem = matchingItems[0];
          const itemKey = getItemKey(originalItem);
          const isOil = String(originalItem.containerType || "").toLowerCase().trim() === "oil";
          if (!isOil && !Number.isInteger(requestLine.quantity)) {
            throw new HttpsError("invalid-argument", "Product exchange quantity must be a whole number");
          }
          const sourceItemIndex = invoiceItems.indexOf(originalItem);
          try {
            claimUniqueExchangeSourceLine(sourceItemIndex, selectedSourceItemIndexes);
          } catch (error) {
            throw new HttpsError("invalid-argument", error.message || "Duplicate exchange line");
          }
          const alreadyReturned = previousReturns.filter((record) => {
            if (originalItem.saleLineId && record.sourceLineId) {
              return String(record.sourceLineId) === String(originalItem.saleLineId);
            }
            if (record.sourceItemIndex !== undefined && record.sourceItemIndex !== null) {
              return Number(record.sourceItemIndex) === sourceItemIndex;
            }
            return !record.sourceLineId && getItemKey(record) === itemKey;
          }).reduce((sum, record) => sum + asNumber(record.quantity), 0);
          const soldQuantity = isOil
            ? asNumber(originalItem.selectedMl ?? (asNumber(originalItem.oilQty) * asNumber(originalItem.qty)))
            : asNumber(originalItem.qty);
          const availableQuantity = getRemainingExchangeableQuantity({
            soldQuantity,
            returnedQuantity: alreadyReturned,
          });
          if (requestLine.quantity > availableQuantity + 0.000001) {
            throw new HttpsError("failed-precondition", `Maximum exchangeable quantity exceeded. Available ${availableQuantity}`);
          }
          lines.push({
            key: itemKey,
            sourceLineId: originalItem.saleLineId || null,
            sourceItemIndex,
            returnQty: requestLine.quantity,
            originalItem,
            isOil,
          });
        }

        const invoiceGrossTotal = getInvoiceGrossTotal(invoice);
        const invoiceItemDiscountTotal = getInvoiceItemDiscountTotal(invoice, invoiceItems);
        const invoiceDiscount = getInvoiceDiscount(invoice, invoiceGrossTotal, invoiceItemDiscountTotal);
        const storedInvoiceTotal = [invoice.total, invoice.finalTotal, invoice.netTotal]
          .map((value) => value === undefined ? NaN : Number(value))
          .find((value) => Number.isFinite(value) && value >= 0);
        const calculatedNetTotal = Math.max(0, invoiceGrossTotal - invoiceItemDiscountTotal - invoiceDiscount);
        const invoiceNetTotal = roundMoney(
          storedInvoiceTotal !== undefined && !(invoiceDiscount > 0 && storedInvoiceTotal >= invoiceGrossTotal)
            ? storedInvoiceTotal
            : calculatedNetTotal
        );
        const previousReturnedAmount = roundMoney(invoice.refundedAmount ?? invoice.returnedTotal ?? 0);
        const grossReturnAmountNow = roundMoney(lines.reduce(
          (sum, line) => sum + getRefundGrossAmount(line.returnQty, line.originalItem),
          0
        ));
        const returnedQtyNow = lines.reduce((sum, line) => sum + (line.isOil ? 0 : line.returnQty), 0);
        const returnedMlNow = lines.reduce((sum, line) => sum + (line.isOil ? line.returnQty : 0), 0);
        const totalProducts = invoiceItems.filter((item) => String(item.containerType || "").toLowerCase() !== "oil")
          .reduce((sum, item) => sum + asNumber(item.qty), 0);
        const totalMl = invoiceItems.filter((item) => String(item.containerType || "").toLowerCase() === "oil")
          .reduce((sum, item) => sum + asNumber(item.selectedMl ?? (asNumber(item.oilQty) * asNumber(item.qty))), 0);
        const fullReturnAfterThisOperation =
          (totalProducts === 0 || asNumber(invoice.refundedQty) + returnedQtyNow >= totalProducts) &&
          (totalMl === 0 || asNumber(invoice.refundedMl) + returnedMlNow >= totalMl);
        const remainingNetAmount = Math.max(0, invoiceNetTotal - previousReturnedAmount);
        const returnBreakdown = calculateRefundLineBreakdown(
          lines.map((line) => ({
            refundQty: line.returnQty,
            originalItem: line.originalItem,
            grossAmount: getRefundGrossAmount(line.returnQty, line.originalItem),
          })),
          {
            invoiceSubtotal: invoiceGrossTotal,
            itemDiscountTotal: invoiceItemDiscountTotal,
            invoiceDiscount,
          }
        );
        const returnAmountNow = roundMoney(Math.min(
          remainingNetAmount,
          fullReturnAfterThisOperation ? remainingNetAmount : returnBreakdown.proportionalRefundAmount
        ));
        if (returnAmountNow < 0 || !Number.isFinite(returnAmountNow)) {
          throw new HttpsError("failed-precondition", "Unable to calculate the returned item's net value");
        }
        const updatedReturnedTotal = roundMoney(previousReturnedAmount + returnAmountNow);
        const updatedSourceNetTotal = roundMoney(Math.max(0, invoiceNetTotal - updatedReturnedTotal));

        // Build inventory deltas from both legs. A product returned and replaced
        // by the same SKU is read and updated once, with both movements preserved.
        const returnInventory = new Map();
        for (const line of lines) {
          const item = line.originalItem;
          const type = String(item.containerType || "").toLowerCase().trim();
          const isReady = READY_TYPES.has(type);
          if (!line.isOil && !isReady) continue; // Blended merchandise goes to returned_items, never back to raw inputs/container stock.
          const productId = line.isOil ? (item.oilId || item.id) : (item.productId || item.id);
          if (!productId || String(productId).includes("/") || String(productId).length > 1200) {
            throw new HttpsError("failed-precondition", "Exchange item inventory ID is missing or invalid");
          }
          const key = String(productId);
          const current = returnInventory.get(key) || {
            productId: key,
            quantity: 0,
            productName: item.name || "المنتج",
            unit: line.isOil ? "ML" : "PCS",
            productType: line.isOil ? "RAW_OIL" : "READY_PRODUCT",
            ref: db().collection("inventory").doc(`${branchId}_${key}`),
          };
          current.quantity += line.returnQty;
          returnInventory.set(key, current);
        }

        const combinedInventory = new Map();
        for (const [key, entry] of returnInventory.entries()) {
          combinedInventory.set(key, {
            ...entry,
            returnQuantity: entry.quantity,
            saleQuantity: 0,
          });
        }
        for (const [key, requirement] of replacementRequirements.entries()) {
          const existing = combinedInventory.get(key) || {
            productId: key,
            ref: requirement.ref,
            productName: requirement.name || "المنتج",
            unit: requirement.kind === "oil" ? "ML" : "PCS",
            productType: requirement.kind === "oil" ? "RAW_OIL" : requirement.kind === "product" ? "READY_PRODUCT" : "CONTAINER",
            returnQuantity: 0,
            saleQuantity: 0,
          };
          existing.saleQuantity += requirement.quantity;
          combinedInventory.set(key, existing);
        }

        const rootInvoiceId = String(invoice.exchangeRootInvoiceId || sourceInvoiceId);
        const rootRef = db().collection("sales").doc(rootInvoiceId);
        const rootSnap = rootInvoiceId === sourceInvoiceId ? sourceSnap : await transaction.get(rootRef);
        if (!rootSnap.exists) throw new HttpsError("failed-precondition", "Original exchange invoice could not be found");
        const rootInvoice = rootSnap.data() || {};
        const rootCustomerId = rootInvoice.customerId ? String(rootInvoice.customerId) : null;
        const sourceCustomerId = invoice.customerId ? String(invoice.customerId) : null;
        if (rootInvoice.branchId !== branchId || rootCustomerId !== sourceCustomerId) {
          throw new HttpsError("failed-precondition", "Exchange history does not match this invoice's customer and branch");
        }
        if (["cancelled", "canceled"].includes(String(rootInvoice.status || "").toLowerCase())) {
          throw new HttpsError("failed-precondition", "The original exchange invoice is cancelled");
        }
        const exchangeSequence = Math.max(0, Math.floor(asNumber(rootInvoice.exchangeCount))) + 1;

        const customerRef = invoice.customerId ? db().collection("customers").doc(invoice.customerId) : null;
        const customerSnap = customerRef ? await transaction.get(customerRef) : null;
        const counterLastNumber = asNumber(counterSnap.data()?.lastNumber);
        if (!Number.isFinite(counterLastNumber) || counterLastNumber < 0) {
          throw new HttpsError("failed-precondition", "Invoice counter is invalid");
        }

        const inventoryEntries = [];
        for (const entry of combinedInventory.values()) {
          const inventorySnap = await transaction.get(entry.ref);
          if (!inventorySnap.exists) {
            throw new HttpsError("failed-precondition", `Inventory record missing for ${entry.productName || entry.productId}`);
          }
          const before = asNumber(inventorySnap.data()?.quantity, NaN);
          if (!Number.isFinite(before) || before < 0) throw new HttpsError("failed-precondition", "Invalid inventory quantity");
          const afterReturn = before + entry.returnQuantity;
          const after = afterReturn - entry.saleQuantity;
          if (after < -0.000001) {
            throw new HttpsError("failed-precondition", `Insufficient stock for ${entry.productName || entry.productId}. Available ${Math.max(0, before + entry.returnQuantity)}, required ${entry.saleQuantity}`);
          }
          inventoryEntries.push({ ...entry, before, afterReturn, after: Math.max(0, after) });
        }

        await assertBusinessDatesOpenInTransaction(
          transaction,
          db(),
          branchId,
          getBusinessDatesForMutation({
            mutationType: "exchange",
            sourceRecord: invoice,
            operationBusinessDate,
          })
        );

        const settlement = calculateExchangeSettlement({
          returnAmount: returnAmountNow,
          replacementAmount: replacementTotals.total,
          method: settlementMethod,
        });
        const newNumber = counterLastNumber + 1;
        const branchCode = String(branchData.code || "BRCH");
        const branchName = String(branchData.name || "Unknown");
        const replacementInvoiceNumber = `${branchCode}-${String(newNumber).padStart(4, "0")}`;
        const now = FieldValue.serverTimestamp();
        const originalSaleDate = invoice.saleDate || invoice.createdAt || null;

        const allocatedReturnLines = [];
        let allocatedAmount = 0;
        returnBreakdown.lines.forEach((line, index) => {
          const amount = index === returnBreakdown.lines.length - 1
            ? roundMoney(returnAmountNow - allocatedAmount)
            : roundMoney(returnBreakdown.proportionalRefundAmount > 0
              ? returnAmountNow * (line.amount / returnBreakdown.proportionalRefundAmount)
              : 0);
          allocatedAmount = roundMoney(allocatedAmount + amount);
          allocatedReturnLines.push({ ...lines[index], ...line, amount });
        });

        const returnWrites = [];
        const returnFinancialWrites = [];
        const returnedItemCostWrites = [];
        for (const line of allocatedReturnLines) {
          const item = line.originalItem;
          const type = String(item.containerType || "").toLowerCase().trim();
          const isOil = type === "oil";
          const isReady = READY_TYPES.has(type);
          const returnRef = db().collection("returns").doc();
          const returnedRefs = [];
          const originalOilComponents = Array.isArray(item.oilComponents) && item.oilComponents.length
            ? item.oilComponents.map((component) => ({
                oilId: component.oilId || component.id || null,
                oilName: component.oilName || "",
                oilCategory: component.oilCategory || "",
                quantityML: asNumber(component.quantityML ?? component.oilQty),
                costPerML: asNumber(component.costPerML),
                cost: asNumber(component.cost),
              }))
            : asNumber(item.oilQty) > 0
              ? [{
                  oilId: item.oilId || item.id || null,
                  oilName: item.oilName || item.name || "",
                  oilCategory: item.oilCategory || "",
                  quantityML: asNumber(item.oilQty),
                  costPerML: asNumber(item.oilCostPerML),
                  cost: asNumber(item.oilCost),
                }]
              : [];

          if (!isOil && !isReady) {
            if (!Number.isInteger(line.returnQty) || line.returnQty > 100) {
              throw new HttpsError("invalid-argument", "Too many blended items in one exchange operation");
            }
            for (let index = 0; index < line.returnQty; index += 1) {
              const returnedRef = db().collection("returned_items").doc();
              returnedRefs.push(returnedRef.id);
              returnWrites.push({
                ref: returnedRef,
                data: {
                  productId: item.productId || item.id,
                  name: item.name || "",
                  oilComponents: toPublicReturnRecord({ oilComponents: originalOilComponents }).oilComponents,
                  quantity: 1,
                  branchId,
                  price: asNumber(item.price),
                  containerId: item.containerId || null,
                  invoiceId: invoice.invoiceNumber || "",
                  invoiceDocId: sourceInvoiceId,
                  containerName: item.containerName || item.sizeLabel || `${item.containerType || ""} ${item.size || ""}`.trim(),
                  containerType: item.containerType || "",
                  size: item.size || "",
                  status: "available",
                  returnId: returnRef.id,
                  exchangeId,
                  exchangeRootInvoiceId: rootInvoiceId,
                  createdAt: now,
                },
              });
              returnedItemCostWrites.push({
                ref: db().collection("returnedItemCosts").doc(returnedRef.id),
                data: {
                  branchId,
                  ...toPrivateReturnedItemCost({
                    unitCost: item.unitCost,
                    oilCost: item.oilCost,
                    oilCostPerML: item.oilCostPerML,
                    containerCost: item.containerCost,
                    oilComponents: originalOilComponents,
                  }),
                },
              });
            }
          }

          returnWrites.push({
            ref: returnRef,
            data: {
              invoiceId: invoice.invoiceNumber || sourceInvoiceId,
              invoiceDocId: sourceInvoiceId,
              sourceLineId: line.sourceLineId,
              sourceItemIndex: line.sourceItemIndex,
              productId: item.productId || item.id,
              productName: item.name || "",
              productType: item.type || "unknown",
              category: item.category || "",
              size: item.size || "",
              unit: String(item.size || "").toLowerCase().includes("ml") ? "ml" : "",
              quantity: line.returnQty,
              amount: line.amount,
              price: line.amount,
              priceBasis: "line_total",
              grossPrice: line.grossAmount,
              discountShare: roundMoney(line.grossAmount - line.amount),
              type: "exchange",
              isExchange: true,
              exchangeId,
              exchangeRootInvoiceId: rootInvoiceId,
              exchangeSequence,
              replacementInvoiceDocId: replacementInvoiceRef.id,
              replacementInvoiceNumber,
              status: "returned",
              branchId,
              branchName: invoice.branchName || branchName,
              businessDate: operationBusinessDate,
              employeeId: invoice.employeeId || null,
              employeeName: invoice.employeeName || "",
              performedBy: uid,
              performedByName: caller.name || caller.displayName || caller.email || "",
              refundPaymentMethod: "exchange",
              refundDate: now,
              originalSaleDate,
              originalOilQty: asNumber(item.oilQty),
              oilComponents: toPublicReturnRecord({ oilComponents: originalOilComponents }).oilComponents,
              originalQty: asNumber(item.qty, 1),
              container: String(item.containerType || "").toUpperCase(),
              containerName: item.containerName || item.sizeLabel || [item.containerType, item.size].filter(Boolean).join(" • "),
              returnedItemIds: returnedRefs,
              returnId: exchangeId,
              createdAt: now,
            },
          });
          returnFinancialWrites.push({
            ref: db().collection("returnFinancials").doc(returnRef.id),
            data: {
              returnId: returnRef.id,
              branchId,
              invoiceDocId: sourceInvoiceId,
              exchangeId,
              oilComponents: originalOilComponents,
              createdAt: now,
            },
          });
        }

        const returnStockRows = inventoryEntries
          .filter((entry) => entry.returnQuantity > 0)
          .map((entry) => ({
            ref: db().collection("stock").doc(),
            data: {
              productId: entry.productId,
              productName: entry.productName || "",
              quantity: entry.returnQuantity,
              before: entry.before,
              after: entry.afterReturn,
              type: "exchange",
              direction: "IN",
              movementType: "EXCHANGE_RETURN",
              movementSource: "EXCHANGE",
              source: "EXCHANGE",
              productType: entry.productType,
              unit: entry.unit,
              branchId,
              branchName,
              invoiceDocId: sourceInvoiceId,
              invoiceNumber: invoice.invoiceNumber || sourceInvoiceId,
              returnId: exchangeId,
              exchangeId,
              employeeId: uid,
              employeeName: caller.name || caller.displayName || caller.email || "",
              businessDate: operationBusinessDate,
              createdAt: now,
            },
          }));

        const saleStockRows = [];
        const saleStockFinancialRows = [];
        const runningInventory = new Map(inventoryEntries.map((entry) => [
          entry.productId,
          entry.afterReturn,
        ]));
        for (const movement of replacementMovements) {
          const movementProductId = String(movement.productId || "");
          const before = runningInventory.has(movementProductId)
            ? runningInventory.get(movementProductId)
            : undefined;
          const after = Number.isFinite(before) ? before - movement.quantity : undefined;
          if (Number.isFinite(after)) runningInventory.set(movementProductId, after);
          const publicMovement = {
            productId: movementProductId,
            productName: movement.productName || "",
            quantity: movement.quantity,
            ...(Number.isFinite(before) ? { before, after } : {}),
            type: "sale",
            direction: "OUT",
            movementType: "SALE",
            movementSource: "EXCHANGE",
            source: "EXCHANGE",
            productType: movement.productType,
            unit: movement.unit,
            price: movement.price,
            total: movement.total,
            branchId,
            branchName,
            invoiceDocId: replacementInvoiceRef.id,
            invoiceNumber: replacementInvoiceNumber,
            employeeId,
            employeeName,
            businessDate: operationBusinessDate,
            exchangeId,
            createdAt: now,
          };
          saleStockRows.push({ ref: movement.ref, data: publicMovement });
          saleStockFinancialRows.push({
            ref: db().collection("stockFinancials").doc(movement.ref.id),
            data: {
              stockLogId: movement.ref.id,
              branchId,
              invoiceDocId: replacementInvoiceRef.id,
              invoiceNumber: replacementInvoiceNumber,
              unitCost: movement.unitCost,
              totalCost: movement.totalCost,
              exchangeId,
              createdAt: now,
              version: 1,
            },
          });
        }

        const writeEstimate =
          inventoryEntries.length + returnStockRows.length + (saleStockRows.length * 2) +
          returnWrites.length + returnFinancialWrites.length + returnedItemCostWrites.length +
          returnedReplacementDocs.size + replacementReturnRecords.size + 10 +
          (rootInvoiceId === sourceInvoiceId ? 0 : 1);
        if (writeEstimate > 450) {
          throw new HttpsError("invalid-argument", "This exchange contains too many records. Split it into smaller operations.");
        }

        const replacementInvoice = {
          customerId: invoice.customerId || null,
          invoiceNumber: replacementInvoiceNumber,
          saleType: "EXCHANGE_REPLACEMENT",
          isExchangeReplacement: true,
          exchangeId,
          exchangeRootInvoiceId: rootInvoiceId,
          exchangeParentInvoiceId: sourceInvoiceId,
          exchangeSequence,
          exchangeCreditAmount: returnAmountNow,
          exchangeSettlement: settlement,
          newItemsCount: cleanedCart.length,
          returnedItemsCount: 0,
          newTotal: replacementTotals.total,
          returnedTotal: 0,
          items: cleanedCart.map((item) => ({
            ...toPublicSaleItem(item),
            unitDiscount: roundMoney(asNumber(item.unitDiscount)),
          })),
          subtotal: replacementTotals.subtotal,
          itemDiscountTotal: replacementTotals.itemDiscountTotal,
          invoiceDiscount: replacementTotals.invoiceDiscount,
          discount: replacementTotals.discount,
          total: replacementTotals.total,
          paymentMethod: "exchange",
          payments: [],
          customerName: invoice.customerName || "",
          customerPhone: invoice.customerPhone || "",
          branchId,
          branchName,
          createdAt: now,
          saleDate: now,
          businessDate: operationBusinessDate,
          status: "completed",
          totalQty: replacementQty,
          refundedQty: 0,
          refundedMl: 0,
          refundedAmount: 0,
          employeeId,
          employeeName,
          enteredBy: caller.name || caller.displayName || caller.email || "Unknown User",
          enteredById: uid,
        };

        const sourceUpdate = {
          hasExchange: true,
          exchangedQty: asNumber(invoice.exchangedQty) + returnedQtyNow,
          exchangedMl: asNumber(invoice.exchangedMl) + returnedMlNow,
          exchangedAmount: roundMoney(asNumber(invoice.exchangedAmount) + returnAmountNow),
          refundedQty: asNumber(invoice.refundedQty) + returnedQtyNow,
          refundedMl: asNumber(invoice.refundedMl) + returnedMlNow,
          refundedAmount: updatedReturnedTotal,
          refundedGrossAmount: roundMoney(asNumber(invoice.refundedGrossAmount) + grossReturnAmountNow),
          refundedDiscountAmount: roundMoney(asNumber(invoice.refundedDiscountAmount) + (grossReturnAmountNow - returnAmountNow)),
          returnedTotal: updatedReturnedTotal,
          newTotal: updatedSourceNetTotal,
          lastExchangeId: exchangeId,
          lastExchangeDate: now,
          lastExchangeBy: uid,
          lastExchangeByName: caller.name || caller.displayName || caller.email || "",
        };
        const rootUpdate = {
          hasExchange: true,
          exchangeCount: exchangeSequence,
          lastExchangeId: exchangeId,
          lastExchangeDate: now,
          lastExchangeBy: uid,
          lastExchangeByName: caller.name || caller.displayName || caller.email || "",
        };

        // All reads are complete. Commit every return, replacement, inventory,
        // cash-settlement, customer, invoice, and idempotency write atomically.
        for (const entry of inventoryEntries) {
          transaction.update(entry.ref, { quantity: entry.after, updatedAt: now });
        }
        for (const row of returnStockRows) transaction.set(row.ref, row.data);
        for (const row of saleStockRows) transaction.set(row.ref, row.data);
        for (const row of saleStockFinancialRows) transaction.set(row.ref, row.data);
        for (const row of returnWrites) transaction.set(row.ref, row.data);
        for (const row of returnFinancialWrites) transaction.set(row.ref, row.data);
        for (const row of returnedItemCostWrites) transaction.set(row.ref, row.data);
        for (const item of cleanedCart.filter((entry) => entry.isReturned)) {
          const returnedEntry = returnedReplacementDocs.get(item.returnedItemId);
          if (!returnedEntry) throw new HttpsError("failed-precondition", "Returned replacement item could not be validated");
          transaction.update(returnedEntry.ref, {
            status: "sold",
            soldAt: now,
            soldInvoiceId: replacementInvoiceRef.id,
          });
        }
        for (const record of replacementReturnRecords.values()) {
          const siblingIds = Array.isArray(record.data.returnedItemIds) ? record.data.returnedItemIds : [];
          const allSold = siblingIds.length > 0 && siblingIds.every((id) => {
            if (returnedReplacementIds.has(id)) return true;
            return returnedReplacementDocs.get(id)?.data?.status === "sold";
          });
          transaction.update(record.ref, { status: allSold ? "sold" : "returned" });
        }
        transaction.update(counterRef, { lastNumber: newNumber });
        transaction.set(replacementInvoiceRef, replacementInvoice);
        transaction.set(replacementFinancialRef, {
          invoiceId: replacementInvoiceRef.id,
          branchId,
          exchangeId,
          createdAt: now,
          ...toPrivateSaleFinancials(cleanedCart, {
            totalCost: replacementCost,
            totalProfit: replacementProfit,
            overallMargin: replacementMargin,
          }),
        });
        transaction.set(exchangeRef, {
          schemaVersion: EXCHANGE_SCHEMA_VERSION,
          exchangeId,
          sequenceNumber: exchangeSequence,
          rootInvoiceId,
          rootInvoiceNumber: rootInvoice.invoiceNumber || rootInvoiceId,
          sourceInvoiceId,
          sourceInvoiceNumber: invoice.invoiceNumber || sourceInvoiceId,
          replacementInvoiceId: replacementInvoiceRef.id,
          replacementInvoiceNumber,
          customerId: invoice.customerId || null,
          customerName: invoice.customerName || "",
          customerPhone: invoice.customerPhone || "",
          branchId,
          branchName,
          businessDate: operationBusinessDate,
          returnedItems: allocatedReturnLines.map((line) => ({
            sourceLineId: line.sourceLineId,
            sourceItemIndex: line.sourceItemIndex,
            productId: line.originalItem.productId || line.originalItem.id || "",
            productName: line.originalItem.name || "",
            containerType: line.originalItem.containerType || "",
            size: line.originalItem.size || "",
            quantity: line.returnQty,
            grossAmount: line.grossAmount,
            itemDiscountShare: line.itemDiscountShare,
            invoiceDiscountShare: line.invoiceDiscountShare,
            amount: line.amount,
          })),
          replacementItems: cleanedCart.map((item) => ({
            saleLineId: item.saleLineId,
            productId: item.id,
            productName: item.name,
            containerType: item.containerType,
            size: item.size,
            quantity: item.qty,
            unitDiscount: item.unitDiscount,
          })),
          returnAmount: returnAmountNow,
          replacementAmount: replacementTotals.total,
          settlement,
          performedBy: uid,
          performedByName: caller.name || caller.displayName || caller.email || "",
          employeeId,
          employeeName,
          createdAt: now,
        });
        const sourceAndRootUpdate = rootInvoiceId === sourceInvoiceId
          ? { ...sourceUpdate, ...rootUpdate }
          : sourceUpdate;
        transaction.update(sourceRef, sourceAndRootUpdate);
        if (rootInvoiceId !== sourceInvoiceId) transaction.update(rootRef, rootUpdate);

        if (customerRef && customerSnap?.exists) {
          const customer = customerSnap.data() || {};
          transaction.update(customerRef, {
            totalSpent: Math.max(0, roundMoney(
              asNumber(customer.totalSpent) + replacementTotals.total - returnAmountNow
            )),
            totalExchanged: roundMoney(asNumber(customer.totalExchanged) + returnAmountNow),
            lastPurchase: now,
            lastExchange: now,
          });
        }

        const response = {
          success: true,
          branchId,
          branchName,
          targetId: exchangeId,
          targetName: `Exchange #${exchangeSequence}`,
          exchange: {
            exchangeId,
            sequenceNumber: exchangeSequence,
            rootInvoiceId,
            sourceInvoiceId,
            replacementInvoiceId: replacementInvoiceRef.id,
            replacementInvoiceNumber,
            returnAmount: returnAmountNow,
            replacementAmount: replacementTotals.total,
            settlement,
            returnedQty: asNumber(invoice.refundedQty) + returnedQtyNow,
            returnedMl: asNumber(invoice.refundedMl) + returnedMlNow,
          },
          invoiceId: replacementInvoiceRef.id,
          invoiceNumber: replacementInvoiceNumber,
          before: { returnedAmount: previousReturnedAmount },
          after: {
            returnedAmount: updatedReturnedTotal,
            replacementAmount: replacementTotals.total,
            cashDirection: settlement.cashDirection,
            cashAmount: settlement.cashAmount,
          },
          logDetails: {
            sourceInvoiceId,
            sourceInvoiceNumber: invoice.invoiceNumber || sourceInvoiceId,
            replacementInvoiceId: replacementInvoiceRef.id,
            replacementInvoiceNumber,
            exchangeSequence,
            returnAmount: returnAmountNow,
            replacementAmount: replacementTotals.total,
            settlement,
            returnedItemsCount: allocatedReturnLines.length,
            replacementItemsCount: cleanedCart.length,
          },
        };
        transaction.set(requestRef, {
          requestId,
          requestedBy: uid,
          sourceInvoiceId,
          requestHash,
          exchangeId,
          response,
          completedAt: now,
        });
        return response;
      });

      return result;
    }
  )
);
