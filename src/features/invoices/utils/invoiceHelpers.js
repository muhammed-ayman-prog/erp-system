import { getBusinessDateKey, normalizeBusinessDateKey, businessDateKeyToUtcDate, asValidDate } from "../../../utils/businessDay";

// ======================================
// OIL COMPOSITION KEY
// ======================================

const getOilCompositionKey = (item) => {
  const containerType = (
    item.containerType ||
    item.container ||
    ""
  )
    .toLowerCase()
    .trim();

  // بيع الزيت الخام له مسار منفصل
  if (containerType === "oil") {
    return "";
  }

  // الخلطات الجديدة
  // أو الفواتير القديمة ذات الزيت الواحد
  const components =
    Array.isArray(item.oilComponents) &&
    item.oilComponents.length > 0
      ? item.oilComponents
      : (() => {
          const oilQty = Number(
            item.oilQty ??
            item.oilQtyML ??
            item.originalOilQty ??
            0
          );

          const oilId =
            item.oilId ||
            item.id ||
            item.productId;

          return oilId && oilQty > 0
            ? [
                {
                  oilId,
                  quantityML: oilQty
                }
              ]
            : [];
        })();

  return components
    .map((component) => {
      const oilId =
        component.oilId ||
        component.id ||
        component.productId ||
        "";

      const quantity = Number(
        component.quantityML ??
        component.oilQty ??
        0
      );

      return {
        oilId: String(oilId).trim(),
        quantity
      };
    })
    .filter(
      component =>
        component.oilId &&
        Number.isFinite(component.quantity) &&
        component.quantity > 0
    )
    .map(
      component =>
        `${component.oilId}:${component.quantity}`
    )
    .sort()
    .join("|");
};


// ======================================
// GET ITEM KEY
// ======================================

export const getKey = (item) => {
  const baseKey = [
    item.productId || item.id || "",

    (
      item.containerType ||
      item.container ||
      ""
    )
      .toLowerCase()
      .trim(),

    item.size || ""
  ].join("_");

  const compositionKey =
    getOilCompositionKey(item);

  return `${baseKey}_${compositionKey}`;
};


// ======================================
// CHECK FULL REFUND
// ======================================

export const isFullyRefunded = (
  refundedQty,
  refundedMl,
  totalProducts,
  totalMl
) => {
  const productsDone =
    totalProducts === 0 ||
    refundedQty >= totalProducts;

  const oilsDone =
    totalMl === 0 ||
    refundedMl >= totalMl;

  return productsDone && oilsDone;
};


// ======================================
// GET INVOICE STATUS
// ======================================

export const getInvoiceStatus = (invoice, t) => {
  const refundedQty = Number(invoice.refundedQty || 0);
  const refundedMl = Number(invoice.refundedMl || 0);
  const exchangedQty = Math.min(refundedQty, Number(invoice.exchangedQty || 0));
  const exchangedMl = Math.min(refundedMl, Number(invoice.exchangedMl || 0));
  const refundOnlyQty = Math.max(0, refundedQty - exchangedQty);
  const refundOnlyMl = Math.max(0, refundedMl - exchangedMl);
  const hasExchange = exchangedQty > 0 || exchangedMl > 0;
  const hasCashRefund = refundOnlyQty > 0 || refundOnlyMl > 0;

  const totalProducts = invoice.items
    ?.filter((item) => String(item.containerType || "").toLowerCase() !== "oil")
    .reduce((sum, item) => sum + Number(item.qty || 0), 0) || 0;
  const totalMl = invoice.items
    ?.filter((item) => String(item.containerType || "").toLowerCase() === "oil")
    .reduce((sum, item) => sum + Number(item.selectedMl ?? (Number(item.oilQty || 0) * Number(item.qty || 0))), 0) || 0;
  const fullyReturned = isFullyRefunded(refundedQty, refundedMl, totalProducts, totalMl);

  const base = { refundedQty, refundedMl, exchangedQty, exchangedMl, fullyRefunded: fullyReturned };
  if (invoice.status === "cancelled" || invoice.status === "canceled") {
    return { color: "gray", text: t("invoices.cancelled"), ...base };
  }
  if (hasExchange && hasCashRefund) {
    return { color: "warning", text: t("invoices.returnedAndExchanged"), ...base };
  }
  if (fullyReturned && hasExchange) {
    return { color: "info", text: t("invoices.exchanged"), ...base };
  }
  if (fullyReturned) {
    return { color: "danger", text: t("invoices.refunded"), ...base };
  }
  if (hasExchange) {
    return { color: "info", text: t("invoices.partiallyExchanged"), ...base };
  }
  if (hasCashRefund) {
    return { color: "warning", text: t("invoices.partialRefunded"), ...base };
  }
  return { color: "success", text: t("invoices.completed"), ...base };
};

// ======================================
// GET SALE TYPE
// ======================================

export const getSaleType = (
  invoice,
  t
) => {
  switch (invoice.saleType) {
    case "EXCHANGE_REPLACEMENT":
      return {
        color: "info",
        text: t("invoices.exchangeReplacement"),
      };

    case "RETURN_RESALE":
      return {
        color: "warning",
        text: t(
          "invoices.returnResale"
        )
      };

    case "MIXED":
      return {
        color: "purple",
        text: t("invoices.mixed")
      };

    default:
      return {
        color: "success",
        text: t("invoices.sale")
      };
  }
};


// ======================================
// FORMAT DATE
// ======================================

export const formatDate = (value, lang = "en") => {
  if (value === null || value === undefined || value === "") return "-";
  const businessDate = normalizeBusinessDateKey(value) || getBusinessDateKey(value);
  const date = businessDateKeyToUtcDate(businessDate);
  return date ? date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { timeZone: "UTC" }) : "-";
};


// ======================================
// FORMAT DATE TIME
// ======================================

export const formatDateTime = (
  value,
  lang = "en"
) => {
  const date = asValidDate(value);
  if (!date) return "-";
  return date.toLocaleString(lang === "ar" ? "ar-EG" : "en-US", { timeZone: "Africa/Cairo" });
};