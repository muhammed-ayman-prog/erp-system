const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const { randomUUID } = require("crypto");
const { withLog } = require("./utils/withLog");
const { getCurrentUser } = require("./utils/getCurrentUser");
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

const db = () => admin.firestore();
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

function normalizeBranchIds(user) {
  const ids = Array.isArray(user?.branchIds)
    ? user.branchIds.filter((id) => typeof id === "string" && id.trim())
    : [];
  if (typeof user?.branchId === "string" && user.branchId.trim()) {
    ids.push(user.branchId.trim());
  }
  return [...new Set(ids)];
}

async function requireCaller(request, allowedRoles) {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Login first");

  const caller = await getCurrentUser(uid);
  if (!caller || caller.status !== "active") {
    throw new HttpsError("permission-denied", "Active user account required");
  }
  if (!allowedRoles.includes(caller.role)) {
    throw new HttpsError("permission-denied", "You are not authorized to perform this action");
  }
  return { uid, caller };
}

function assertBranchAccess(caller, branchId) {
  if (caller.role === "owner") return;
  if (!normalizeBranchIds(caller).includes(branchId)) {
    throw new HttpsError("permission-denied", "You are not authorized for this branch");
  }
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
      const { uid, caller } = await requireCaller(request, SALES_ROLES);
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
      const cleanedCart = cart.map((item) => ({ ...item }));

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
        await assertBusinessDatesOpenInTransaction(transaction, db(), branchId, [businessDate]);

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
      const { uid, caller } = await requireCaller(request, MANAGEMENT_ROLES);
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
            price: payment.amount,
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
      const { uid, caller } = await requireCaller(request, MANAGEMENT_ROLES);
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
              productId: item.productId || item.id,
              productName: item.name || "",
              productType: item.type || "unknown",
              category: item.category || "",
              size: item.size || "",
              unit: String(item.size || "").toLowerCase().includes("ml") ? "ml" : "",
              quantity: line.refundQty,
              price: line.amount,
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
