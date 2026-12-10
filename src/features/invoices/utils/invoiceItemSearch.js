import { localizeProductCategory, localizeProductType } from "../../../utils/productLabels.js";

const INVOICE_FIELDS = [
  "invoiceNumber",
  "customerName",
  "customerPhone",
  "employeeName",
  "branchName",
  "paymentMethod",
  "total",
];

const ITEM_FIELDS = [
  "name",
  "productName",
  "productNameAr",
  "nameAr",
  "title",
  "productId",
  "id",
  "category",
  "categoryName",
  "subCategory",
  "subCategoryName",
  "customCategoryName",
  "type",
  "itemType",
  "productType",
  "saleMode",
  "containerType",
  "containerName",
  "size",
  "oilName",
  "oilCategory",
  "oilId",
];

const OIL_COMPONENT_FIELDS = [
  "oilName",
  "name",
  "productName",
  "oilCategory",
  "category",
  "oilId",
  "productId",
  "id",
];

/** Normalize Arabic and English text consistently for invoice search. */
export const normalizeInvoiceSearchValue = (value) =>
  String(value ?? "")
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const readFields = (record, fields) =>
  fields.map((field) => record?.[field]).filter(
    (value) => value !== undefined && value !== null && value !== ""
  );

const getLocalizedCategoryValues = (item, t) => {
  if (typeof t !== "function") return [];

  return [item?.category, item?.subCategory, item?.oilCategory]
    .filter(Boolean)
    .map((value) => localizeProductCategory(value, t));
};

const getLocalizedTypeValues = (item, t) => {
  if (typeof t !== "function") return [];

  return [item?.type, item?.itemType, item?.productType]
    .filter(Boolean)
    .map((value) => localizeProductType(value, t));
};

const getItemSearchValues = (item, t) => {
  if (!item || typeof item !== "object") return [];

  const oilComponents = Array.isArray(item.oilComponents)
    ? item.oilComponents
    : [];

  const componentValues = oilComponents.flatMap((component) => [
    ...readFields(component, OIL_COMPONENT_FIELDS),
    ...(typeof t === "function" && component?.oilCategory
      ? [localizeProductCategory(component.oilCategory, t)]
      : []),
  ]);

  return [
    ...readFields(item, ITEM_FIELDS),
    ...getLocalizedCategoryValues(item, t),
    ...getLocalizedTypeValues(item, t),
    ...componentValues,
  ];
};

/**
 * Match an invoice against its header fields and the actual sold line items.
 * Oil blends are searchable by every oil component, not just the first oil.
 */
export const invoiceMatchesSearch = (invoice, searchValue, t) => {
  const query = normalizeInvoiceSearchValue(searchValue);
  if (!query) return true;
  if (!invoice || typeof invoice !== "object") return false;

  const itemValues = Array.isArray(invoice.items)
    ? invoice.items.flatMap((item) => getItemSearchValues(item, t))
    : [];

  const searchableText = normalizeInvoiceSearchValue(
    [...readFields(invoice, INVOICE_FIELDS), ...itemValues].join(" ")
  );

  // Requiring all terms makes searches such as "oriental a" and
  // multi-word oil names work even when the source uses hyphens/underscores.
  return query.split(" ").filter(Boolean).every((term) => searchableText.includes(term));
};
