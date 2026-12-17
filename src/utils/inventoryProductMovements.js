import { getRecordBusinessDate } from "./businessDay.js";
import {
  getUndonePurchaseReferenceIds,
  getCancelledSaleInvoicePairs,
  shouldIncludeInventoryStockMovement,
} from "./inventoryMovementFilters.js";

const normalize = (value) => String(value || "").trim().toUpperCase();
const isReversed = (record) =>
  record?.reversed === true ||
  record?.isReversed === true ||
  normalize(record?.status) === "REVERSED";

const getTimestamp = (value) => {
  if (typeof value?.toMillis === "function") return value.toMillis();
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
    movement?.type,
    movement?.source,
  ].map(normalize);

  if (values.some((value) => value === "WASTE")) return "waste";
  if (values.some((value) => value === "PURCHASE_EDIT_INCREASE")) return "purchaseEditIncrease";
  if (values.some((value) => value === "PURCHASE_EDIT_DECREASE")) return "purchaseEditDecrease";
  if (values.some((value) => value === "PURCHASE_UNDO" || value === "UNDO_PURCHASE")) return "purchaseUndo";
  if (values.some((value) => value === "PURCHASE" || value.startsWith("PURCHASE_"))) return "purchase";
  if (values.some((value) => value === "REFUND" || value === "RETURN")) return "return";
  if (values.some((value) => value === "EXCHANGE_RETURN") ||
    (values.some((value) => value === "EXCHANGE") && normalize(movement?.direction) === "IN")) return "exchangeReturn";
  if (values.some((value) => value === "INVOICE_CANCEL" || value === "CANCEL_SALE" || value === "CANCEL")) return "invoiceCancel";
  if (values.some((value) => value === "SALE")) return "sale";
  if (values.some((value) => value === "TRANSACTION_REVERSAL")) return "reversal";
  return "other";
};

const getStockDirection = (movement) => {
  const explicitDirection = normalize(movement?.direction);
  if (explicitDirection === "IN" || explicitDirection === "OUT") return explicitDirection;

  const recordType = String(movement?.type || "").trim().toLowerCase();
  return recordType === "sale" || recordType === "waste" ? "OUT" : "IN";
};

const toMovement = ({ record, id, date, direction, label, source }) => ({
  id: id || `${source}-${date}-${record?.productId || "product"}-${getTimestamp(record?.createdAt)}-${record?.referenceId || record?.invoiceDocId || record?.qty || record?.quantity || "movement"}`,
  date,
  timestamp: getTimestamp(record?.createdAt),
  direction,
  quantity: Number(record?.quantity ?? record?.qty) || 0,
  label,
  source,
  before: record?.before,
  after: record?.after,
  reference: record?.invoiceNumber || record?.invoiceId || record?.purchaseId || record?.referenceId || record?.invoiceDocId || "",
  actor: record?.userName || record?.user || record?.approvedByName || "",
  note: record?.note || record?.reason || "",
  wasteType: record?.wasteType || "",
  fromBranch: record?.fromBranch || "",
  toBranch: record?.toBranch || "",
});

/**
 * Builds the active, selected-month movement detail for one product.
 * It deliberately uses the same cancellation, purchase-undo and resale
 * exclusions as the Inventory page's existing monthly totals.
 */
export function getProductInventoryMovements({
  productId,
  stockRows = [],
  transfers = [],
  adjustments = [],
  branchId = "",
  monthKey = "",
} = {}) {
  if (!productId || !monthKey) return { incoming: [], outgoing: [] };

  const movements = [];
  const undonePurchaseReferenceIds = getUndonePurchaseReferenceIds(stockRows);
  const cancelledSaleInvoicePairs = getCancelledSaleInvoicePairs(stockRows);

  stockRows.forEach((record) => {
    if (record?.productId !== productId) return;
    if (!shouldIncludeInventoryStockMovement(record, undonePurchaseReferenceIds, cancelledSaleInvoicePairs)) return;

    const recordType = String(record?.type || "").trim().toLowerCase();
    const movementType = normalize(record?.movementType || record?.movementSource);
    if (recordType === "resell" || movementType === "RETURN_RESALE") return;

    const date = getRecordBusinessDate(record, ["createdAt"]);
    if (!date || date.slice(0, 7) !== monthKey) return;

    const movement = toMovement({
      record,
      id: record.id,
      date,
      direction: getStockDirection(record),
      label: getStockMovementLabel(record),
      source: "stock",
    });
    if (movement.quantity > 0) movements.push(movement);
  });

  // A transfer has two branch effects. Show only the effect for the selected
  // branch; in all-branches mode transfers are internal and net to zero.
  if (branchId && branchId !== "all" && branchId !== "__all_assigned__") {
    transfers.forEach((record) => {
      if (record?.productId !== productId || isReversed(record)) return;
      const date = getRecordBusinessDate(record, ["transferDate", "createdAt"]);
      if (!date || date.slice(0, 7) !== monthKey) return;

      let direction = "";
      let label = "";
      if (record.fromBranch === branchId) {
        direction = "OUT";
        label = "transferOut";
      } else if (record.toBranch === branchId) {
        direction = "IN";
        label = "transferIn";
      }
      if (!direction) return;

      const movement = toMovement({
        record,
        id: record.id,
        date,
        direction,
        label,
        source: "transfer",
      });
      if (movement.quantity > 0) movements.push(movement);
    });
  }

  adjustments.forEach((record) => {
    if (record?.productId !== productId || isReversed(record)) return;
    const date = getRecordBusinessDate(record, ["createdAt"]);
    if (!date || date.slice(0, 7) !== monthKey) return;

    const adjustmentType = String(record?.adjustType || record?.type || "").trim().toLowerCase();
    const direction = adjustmentType === "increase" ? "IN" : "OUT";
    const movement = toMovement({
      record,
      id: record.id,
      date,
      direction,
      label: direction === "IN" ? "adjustmentIncrease" : "adjustmentDecrease",
      source: "adjustment",
    });
    if (movement.quantity > 0) movements.push(movement);
  });

  movements.sort((a, b) => b.date.localeCompare(a.date) || b.timestamp - a.timestamp || String(b.id).localeCompare(String(a.id)));

  return {
    incoming: movements.filter((movement) => movement.direction === "IN"),
    outgoing: movements.filter((movement) => movement.direction === "OUT"),
  };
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
