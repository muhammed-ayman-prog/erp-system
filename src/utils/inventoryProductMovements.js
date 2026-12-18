import { getRecordBusinessDate } from "./businessDay.js";

const normalize = (value) => String(value ?? "").trim().toUpperCase();

const isReversed = (record) =>
  record?.reversed === true ||
  record?.isReversed === true ||
  normalize(record?.status) === "REVERSED";

const getTimestamp = (value) => {
  if (typeof value?.toMillis === "function") return value.toMillis();
  if (typeof value?.toDate === "function") return value.toDate().getTime();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = new Date(value).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const getStockMovementLabel = (movement) => {
  const values = [
    movement?.movementType,
    movement?.movementSource,
    movement?.source,
    movement?.type,
  ].map(normalize);

  if (values.includes("WASTE")) return "waste";
  if (values.includes("PURCHASE_EDIT_INCREASE")) return "purchaseEditIncrease";
  if (values.includes("PURCHASE_EDIT_DECREASE")) return "purchaseEditDecrease";
  if (values.includes("PURCHASE_UNDO") || values.includes("UNDO_PURCHASE")) return "purchaseUndo";
  if (values.includes("TRANSACTION_REVERSAL")) return "reversal";
  if (values.includes("TRANSFER_IN")) return "transferIn";
  if (values.includes("TRANSFER_OUT")) return "transferOut";
  if (values.includes("ADJUST_INCREASE")) return "adjustmentIncrease";
  if (values.includes("ADJUST_DECREASE")) return "adjustmentDecrease";
  if (values.includes("INVOICE_CANCEL") || values.includes("CANCEL_SALE") || values.includes("CANCEL")) return "invoiceCancel";
  if (values.includes("EXCHANGE_RETURN")) return "exchangeReturn";
  if (values.includes("EXCHANGE")) {
    return normalize(movement?.direction) === "OUT" ? "exchangeOut" : "exchangeReturn";
  }
  if (values.includes("REFUND") || values.includes("RETURN")) return "return";
  if (values.some((value) => value === "PURCHASE" || value.startsWith("PURCHASE_"))) return "purchase";
  if (values.includes("SALE")) return "sale";
  return "other";
};

const getStockDirection = (movement) => {
  const explicitDirection = normalize(movement?.direction);
  if (explicitDirection === "IN" || explicitDirection === "OUT") return explicitDirection;

  const values = [
    movement?.movementType,
    movement?.movementSource,
    movement?.source,
    movement?.type,
  ].map(normalize);
  if (
    values.some((value) =>
      value === "SALE" ||
      value === "WASTE" ||
      value === "PURCHASE_UNDO" ||
      value === "UNDO_PURCHASE" ||
      value === "PURCHASE_EDIT_DECREASE" ||
      value === "TRANSFER_OUT" ||
      value === "ADJUST_DECREASE"
    )
  ) return "OUT";

  return "IN";
};

const getMovementDate = (record, fallbackFields = ["createdAt"]) =>
  getRecordBusinessDate(record, fallbackFields);

const getReversalDetails = (record, originalDateFields = ["createdAt"]) => {
  const rawReversalAt = record?.reversedAt || record?.reversalAt || null;
  const reversalBusinessDate = String(record?.reversedBusinessDate || "").trim();

  if (!rawReversalAt && !reversalBusinessDate) {
    return {
      date: getMovementDate(record, originalDateFields),
      timestamp: getTimestamp(record?.createdAt),
      estimated: true,
    };
  }

  const dateRecord = {
    ...record,
    businessDate: reversalBusinessDate || "",
    createdAt: rawReversalAt || record?.createdAt,
  };

  return {
    // Do not fall back to transferDate here; the reversal timestamp is the date
    // of the undo, not the effective date of the original transfer.
    date: getMovementDate(dateRecord, ["createdAt"]),
    timestamp: getTimestamp(rawReversalAt || record?.createdAt),
    estimated: false,
  };
};

const toMovement = ({
  record,
  id,
  date,
  timestamp,
  direction,
  label,
  source,
  quantity,
  reversal = false,
  reversedOriginal = false,
  reversedDate = "",
  dateEstimated = false,
  note,
  actor,
}) => ({
  id: id || `${source}-${date}-${record?.productId || "product"}-${timestamp || getTimestamp(record?.createdAt)}-${record?.referenceId || record?.invoiceDocId || record?.qty || record?.quantity || "movement"}`,
  date,
  timestamp: Number.isFinite(timestamp) ? timestamp : getTimestamp(record?.createdAt),
  direction,
  quantity: Number(quantity ?? record?.quantity ?? record?.qty) || 0,
  label,
  source,
  reversal,
  reversedOriginal,
  reversedDate,
  dateEstimated,
  before: record?.before,
  after: record?.after,
  reference: record?.invoiceNumber || record?.invoiceId || record?.purchaseId || record?.referenceId || record?.invoiceDocId || record?.id || "",
  actor: actor || record?.userName || record?.user || record?.approvedByName || record?.employeeName || "",
  note: note ?? record?.note ?? record?.reason ?? "",
  wasteType: record?.wasteType || "",
  fromBranch: record?.fromBranch || "",
  toBranch: record?.toBranch || "",
  branchId: record?.branchId || "",
  unit: record?.unit || record?.unitLabel || record?.measurementUnit || "",
});

const isReturnedResaleMovement = (record) =>
  String(record?.type || "").trim().toLowerCase() === "resell" ||
  normalize(record?.movementType || record?.movementSource || record?.source) === "RETURN_RESALE";

const invertDirection = (direction) => direction === "IN" ? "OUT" : "IN";

const isAggregateScope = (branchId) =>
  branchId === "all" || branchId === "__all_assigned__";

const getTransferScopeDirection = (record, branchId, branchIds) => {
  if (!isAggregateScope(branchId)) {
    if (record?.fromBranch === branchId) return "OUT";
    if (record?.toBranch === branchId) return "IN";
    return "";
  }

  if (branchId === "all") return "INTERNAL";

  const scope = new Set((Array.isArray(branchIds) ? branchIds : []).map(String));
  const fromIncluded = scope.has(String(record?.fromBranch || ""));
  const toIncluded = scope.has(String(record?.toBranch || ""));
  if (fromIncluded && toIncluded) return "INTERNAL";
  if (fromIncluded) return "OUT";
  if (toIncluded) return "IN";
  return "";
};

const getEditHistory = (record) =>
  Array.isArray(record?.editHistory) ? record.editHistory : [];

const getInitialQuantity = (record) => {
  const firstEdit = getEditHistory(record)[0];
  const original = Number(firstEdit?.fromQty);
  return firstEdit && Number.isFinite(original) && original >= 0
    ? original
    : Number(record?.qty ?? record?.quantity) || 0;
};

const getEditDate = (edit) => getMovementDate({
  businessDate: edit?.businessDate || "",
  createdAt: edit?.editedAt || edit?.createdAt,
}, ["createdAt"]);

const getEditTimestamp = (edit) => getTimestamp(edit?.editedAt || edit?.createdAt);

const buildTransferEvents = (record, branchId, branchIds) => {
  const baseDirection = getTransferScopeDirection(record, branchId, branchIds);
  if (!baseDirection) return [];

  const dateFields = ["transferDate", "createdAt"];
  const originalDate = getMovementDate(record, dateFields);
  const originalTimestamp = getTimestamp(record?.createdAt);
  const reversedOriginal = isReversed(record);
  const reversalDetails = reversedOriginal ? getReversalDetails(record, dateFields) : null;
  const finalQuantity = Number(record?.qty ?? record?.quantity) || 0;
  const initialQuantity = getInitialQuantity(record);
  const events = [];

  if (initialQuantity > 0 && originalDate) {
    events.push({
      record,
      id: `transfer-${record.id || `${record.fromBranch}-${record.toBranch}-${originalDate}`}`,
      date: originalDate,
      timestamp: originalTimestamp,
      direction: baseDirection,
      label: baseDirection === "INTERNAL"
        ? "internalTransfer"
        : baseDirection === "IN" ? "transferIn" : "transferOut",
      source: "transfer",
      quantity: initialQuantity,
      reversedOriginal,
      reversedDate: reversalDetails?.date || "",
      note: record?.reversalReason || record?.note || record?.reason || "",
      actor: record?.userName || record?.user || record?.requestedByName || "",
    });
  }

  getEditHistory(record).forEach((edit, index) => {
    const fromQty = Number(edit?.fromQty);
    const toQty = Number(edit?.toQty);
    if (!Number.isFinite(fromQty) || !Number.isFinite(toQty)) return;
    const delta = toQty - fromQty;
    const date = getEditDate(edit);
    if (!delta || !date) return;

    const direction = baseDirection === "INTERNAL"
      ? "INTERNAL"
      : delta > 0 ? baseDirection : invertDirection(baseDirection);
    events.push({
      record,
      id: `transfer-edit-${record.id || "transfer"}-${index}`,
      date,
      timestamp: getEditTimestamp(edit),
      direction,
      label: "transferEdit",
      source: "transfer-edit",
      quantity: Math.abs(delta),
      reversedOriginal,
      reversedDate: reversalDetails?.date || "",
      note: `${fromQty} → ${toQty}`,
      actor: edit?.editedByName || edit?.editedBy || "",
    });
  });

  if (reversedOriginal && finalQuantity > 0) {
    const reversalDate = reversalDetails?.date || originalDate;
    const reversalDirection = baseDirection === "INTERNAL" ? "INTERNAL" : invertDirection(baseDirection);
    if (reversalDate) {
      events.push({
        record,
        id: `transfer-reversal-${record.id || `${record.fromBranch}-${record.toBranch}-${originalDate}`}`,
        date: reversalDate,
        timestamp: reversalDetails?.timestamp || originalTimestamp,
        direction: reversalDirection,
        label: reversalDirection === "INTERNAL" ? "internalTransferReversal" : "transferReversal",
        source: "transfer-reversal",
        quantity: finalQuantity,
        reversal: true,
        dateEstimated: reversalDetails?.estimated === true,
        note: record?.reversalReason || "",
        actor: record?.reversedByName || record?.reversedBy || "",
      });
    }
  }

  return events;
};

const buildAdjustmentEvents = (record) => {
  const quantity = Number(record?.qty ?? record?.quantity) || 0;
  if (quantity <= 0) return [];
  const adjustmentType = String(record?.adjustType || record?.type || "").trim().toLowerCase();
  if (!["increase", "decrease"].includes(adjustmentType)) return [];

  const baseDirection = adjustmentType === "increase" ? "IN" : "OUT";
  const originalDate = getMovementDate(record);
  const originalTimestamp = getTimestamp(record?.createdAt);
  const reversedOriginal = isReversed(record);
  const reversalDetails = reversedOriginal ? getReversalDetails(record) : null;
  const initialQuantity = getInitialQuantity(record);
  const events = [];

  if (initialQuantity > 0 && originalDate) {
    events.push({
      record,
      id: `adjustment-${record.id || `${record.branchId}-${originalDate}`}`,
      date: originalDate,
      timestamp: originalTimestamp,
      direction: baseDirection,
      label: baseDirection === "IN" ? "adjustmentIncrease" : "adjustmentDecrease",
      source: "adjustment",
      quantity: initialQuantity,
      reversedOriginal,
      reversedDate: reversalDetails?.date || "",
      note: record?.reversalReason || record?.reason || "",
      actor: record?.userName || record?.user || "",
    });
  }

  getEditHistory(record).forEach((edit, index) => {
    const fromQty = Number(edit?.fromQty);
    const toQty = Number(edit?.toQty);
    if (!Number.isFinite(fromQty) || !Number.isFinite(toQty)) return;
    const delta = toQty - fromQty;
    const date = getEditDate(edit);
    if (!delta || !date) return;

    events.push({
      record,
      id: `adjustment-edit-${record.id || "adjustment"}-${index}`,
      date,
      timestamp: getEditTimestamp(edit),
      direction: delta > 0 ? baseDirection : invertDirection(baseDirection),
      label: "adjustmentEdit",
      source: "adjustment-edit",
      quantity: Math.abs(delta),
      reversedOriginal,
      reversedDate: reversalDetails?.date || "",
      note: `${fromQty} → ${toQty}${edit?.note ? ` · ${edit.note}` : ""}`,
      actor: edit?.editedByName || edit?.editedBy || "",
    });
  });

  if (reversedOriginal) {
    const reversalDate = reversalDetails?.date || originalDate;
    if (reversalDate) {
      events.push({
        record,
        id: `adjustment-reversal-${record.id || `${record.branchId}-${originalDate}`}`,
        date: reversalDate,
        timestamp: reversalDetails?.timestamp || originalTimestamp,
        direction: invertDirection(baseDirection),
        label: "adjustmentReversal",
        source: "adjustment-reversal",
        quantity,
        reversal: true,
        dateEstimated: reversalDetails?.estimated === true,
        note: record?.reversalReason || "",
        actor: record?.reversedByName || record?.reversedBy || "",
      });
    }
  }

  return events;
};

const toDisplayMovement = (event) => toMovement(event);

/**
 * Build the complete audit trail from the live inventory ledgers.
 * Stock rows cover sales, purchases, purchase edits/undo, refunds, exchanges,
 * waste, invoice cancellations and explicit transaction reversals. Transfers
 * and manual adjustments have their own ledgers and are expanded to include
 * every later edit and reversal event.
 */
export function getProductInventoryMovements({
  productId,
  stockRows = [],
  transfers = [],
  adjustments = [],
  branchId = "",
  branchIds = [],
  monthKey = "",
} = {}) {
  if (!productId || !monthKey) {
    return { incoming: [], outgoing: [], internalTransfers: [] };
  }

  const movements = [];

  // Do not hide either side of purchase undos or invoice cancellations: both
  // are real ledger events, and their IN/OUT pair nets to zero.
  stockRows.forEach((record) => {
    if (record?.productId !== productId || isReturnedResaleMovement(record)) return;

    const date = getMovementDate(record);
    if (!date || date.slice(0, 7) !== monthKey) return;

    const reversedOriginal = isReversed(record);
    const reversalDetails = reversedOriginal ? getReversalDetails(record) : null;
    const movement = toMovement({
      record,
      id: record.id ? `stock-${record.id}` : undefined,
      date,
      timestamp: getTimestamp(record?.createdAt),
      direction: getStockDirection(record),
      label: getStockMovementLabel(record),
      source: "stock",
      reversedOriginal,
      reversedDate: reversalDetails?.date || "",
      note: record?.reversalReason || record?.note || record?.reason || "",
    });
    if (movement.quantity > 0) movements.push(movement);
  });

  transfers.forEach((record) => {
    if (record?.productId !== productId) return;
    buildTransferEvents(record, branchId, branchIds).forEach((event) => {
      if (event.date && event.date.slice(0, 7) === monthKey && event.quantity > 0) {
        movements.push(toDisplayMovement(event));
      }
    });
  });

  adjustments.forEach((record) => {
    if (record?.productId !== productId) return;
    if (isAggregateScope(branchId) && branchId === "__all_assigned__" &&
      Array.isArray(branchIds) && branchIds.length && !branchIds.includes(record?.branchId)) return;

    buildAdjustmentEvents(record).forEach((event) => {
      if (event.date && event.date.slice(0, 7) === monthKey && event.quantity > 0) {
        movements.push(toDisplayMovement(event));
      }
    });
  });

  movements.sort((a, b) =>
    b.date.localeCompare(a.date) ||
    b.timestamp - a.timestamp ||
    String(b.id).localeCompare(String(a.id))
  );

  return {
    incoming: movements.filter((movement) => movement.direction === "IN"),
    outgoing: movements.filter((movement) => movement.direction === "OUT"),
    internalTransfers: movements.filter((movement) => movement.direction === "INTERNAL"),
  };
}

/**
 * Calculates the Inventory cards from exactly the same ledger events as the
 * popup. The closing figure is movement-derived; live quantity still comes
 * from the inventory collection and is never recalculated or written here.
 */
export function buildInventoryMovementStats({
  stockRows = [],
  transfers = [],
  adjustments = [],
  branchId = "",
  branchIds = [],
  monthKey = "",
} = {}) {
  const result = {};

  const addMovement = (productId, date, direction, quantity) => {
    if (!productId || !date || !Number.isFinite(quantity) || quantity <= 0 || direction === "INTERNAL") return;
    if (!result[productId]) {
      result[productId] = { opening: 0, inQty: 0, outQty: 0, closing: 0 };
    }
    const stats = result[productId];
    if (date < monthKey) {
      stats.opening += direction === "IN" ? quantity : -quantity;
    } else if (date.slice(0, 7) === monthKey) {
      if (direction === "IN") stats.inQty += quantity;
      else stats.outQty += quantity;
    }
  };

  stockRows.forEach((row) => {
    if (!row?.productId || isReturnedResaleMovement(row)) return;
    addMovement(
      row.productId,
      getMovementDate(row),
      getStockDirection(row),
      Number(row?.quantity) || 0
    );
  });

  transfers.forEach((row) => {
    if (!row?.productId) return;
    buildTransferEvents(row, branchId, branchIds).forEach((event) => {
      addMovement(row.productId, event.date, event.direction, Number(event.quantity));
    });
  });

  adjustments.forEach((row) => {
    if (!row?.productId) return;
    if (isAggregateScope(branchId) && branchId === "__all_assigned__" &&
      Array.isArray(branchIds) && branchIds.length && !branchIds.includes(row?.branchId)) return;

    buildAdjustmentEvents(row).forEach((event) => {
      addMovement(row.productId, event.date, event.direction, Number(event.quantity));
    });
  });

  Object.values(result).forEach((stats) => {
    stats.closing = stats.opening + stats.inQty - stats.outQty;
  });

  return result;
}

/** Matches the same category groups used by the Purchases product grid. */
export function matchesInventoryProductCategory(product, selectedCategory = "all") {
  if (!product) return false;
  if (!selectedCategory || selectedCategory === "all") return true;

  if (selectedCategory.startsWith("custom:")) {
    return String(product.type || "").trim().toLowerCase() === "product" &&
      String(product.customCategoryKey || "") === selectedCategory.slice("custom:".length);
  }

  const category = String(product.category || "").trim().toLowerCase();
  const type = String(product.type || "").trim().toLowerCase();

  if (selectedCategory === "french") return category === "french";
  if (selectedCategory === "oriental") return category.startsWith("oriental");
  if (selectedCategory === "body") return category === "makhmaria" || category === "musk";
  if (selectedCategory === "original") return category === "original";
  if (selectedCategory === "containers") return category === "container" || type === "container";
  return false;
}
