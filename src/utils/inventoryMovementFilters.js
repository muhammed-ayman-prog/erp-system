const normalizeMovementType = (value) => String(value || "").trim().toUpperCase();

const getPurchaseReferenceId = (movement) => {
  const referenceId = movement?.referenceId || movement?.purchaseId;
  return typeof referenceId === "string" && referenceId.trim()
    ? referenceId.trim()
    : "";
};

const isPurchaseUndoMovement = (movement) => {
  const movementType = normalizeMovementType(movement?.movementType);
  const legacyType = normalizeMovementType(movement?.type);

  return movementType === "PURCHASE_UNDO" ||
    legacyType === "PURCHASE_UNDO" ||
    legacyType === "UNDO_PURCHASE";
};

const getInvoiceDocumentId = (movement) => {
  const value = movement?.invoiceDocId;
  return typeof value === "string" && value.trim() ? value.trim() : "";
};

const getInvoiceProductKey = (movement) => {
  const invoiceDocId = getInvoiceDocumentId(movement);
  const productId = typeof movement?.productId === "string"
    ? movement.productId.trim()
    : "";

  return invoiceDocId && productId
    ? JSON.stringify([invoiceDocId, productId])
    : "";
};

const isSaleMovement = (movement) => {
  const movementType = normalizeMovementType(movement?.movementType);
  const movementSource = normalizeMovementType(movement?.movementSource);
  const legacyType = normalizeMovementType(movement?.type);
  const source = normalizeMovementType(movement?.source);

  return movementType === "SALE" ||
    movementSource === "SALE" ||
    legacyType === "SALE" ||
    legacyType === "sale" ||
    source === "SALE";
};

const isInvoiceCancelMovement = (movement) => {
  const movementType = normalizeMovementType(movement?.movementType);
  const movementSource = normalizeMovementType(movement?.movementSource);
  const legacyType = normalizeMovementType(movement?.type);
  const source = normalizeMovementType(movement?.source);

  return movementType === "INVOICE_CANCEL" ||
    movementSource === "INVOICE_CANCEL" ||
    legacyType === "INVOICE_CANCEL" ||
    legacyType === "CANCEL" ||
    source === "INVOICE_CANCEL";
};

/**
 * Collect purchase IDs that have a recorded undo movement.
 * Original purchase rows, purchase edits, and purchase undo rows share a
 * purchase reference. No additional Firestore reads are required.
 */
export const getUndonePurchaseReferenceIds = (stockRows = []) => {
  const undonePurchaseIds = new Set();

  stockRows.forEach((movement) => {
    if (!isPurchaseUndoMovement(movement)) return;

    const referenceId = getPurchaseReferenceId(movement);
    if (referenceId) undonePurchaseIds.add(referenceId);
  });

  return undonePurchaseIds;
};

/**
 * Find cancelled sale invoice/product pairs represented by BOTH:
 * - the original SALE stock movement (OUT), and
 * - the matching INVOICE_CANCEL stock movement (IN).
 *
 * The observed APS records link these rows through invoiceDocId and productId.
 * Pairing by both fields avoids hiding unrelated sales with the same quantity.
 */
export const getCancelledSaleInvoicePairs = (stockRows = []) => {
  const salePairs = new Set();
  const cancellationPairs = new Set();

  stockRows.forEach((movement) => {
    const key = getInvoiceProductKey(movement);
    if (!key) return;

    if (isSaleMovement(movement)) salePairs.add(key);
    if (isInvoiceCancelMovement(movement)) cancellationPairs.add(key);
  });

  return new Set(
    [...cancellationPairs].filter((key) => salePairs.has(key))
  );
};

/**
 * Keep ordinary stock movements, but exclude both sides of a confirmed
 * cancelled-sale pair and all rows belonging to an undone purchase from the
 * Inventory page's normal monthly IN/OUT totals. Ledger rows stay untouched.
 */
export const shouldIncludeInventoryStockMovement = (
  movement,
  undonePurchaseReferenceIds = new Set(),
  cancelledSaleInvoicePairs = new Set()
) => {
  const invoiceProductKey = getInvoiceProductKey(movement);
  if (
    invoiceProductKey &&
    cancelledSaleInvoicePairs.has(invoiceProductKey) &&
    (isSaleMovement(movement) || isInvoiceCancelMovement(movement))
  ) {
    return false;
  }

  const movementType = normalizeMovementType(movement?.movementType);
  const movementSource = normalizeMovementType(movement?.movementSource);
  const legacyType = normalizeMovementType(movement?.type);
  const isPurchaseMovement =
    movementSource === "PURCHASE" ||
    movementType === "PURCHASE" ||
    movementType.startsWith("PURCHASE_") ||
    legacyType === "PURCHASE" ||
    legacyType.startsWith("PURCHASE_") ||
    legacyType === "UNDO_PURCHASE";

  if (!isPurchaseMovement) return true;

  const referenceId = getPurchaseReferenceId(movement);
  if (!referenceId) return true;

  return !undonePurchaseReferenceIds.has(referenceId);
};
