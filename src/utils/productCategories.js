export const CUSTOM_PRODUCT_CATEGORY_OPTION = "__create_custom_category__";
// UI-only selector value. It is normalized to the legacy persisted type "product".
export const CUSTOM_READY_PRODUCT_TYPE_OPTION = "__custom_ready_product_category__";

const RESERVED_CATEGORY_KEYS = new Set([
  "french",
  "oriental",
  "body",
  "original",
  "musk",
  "cream",
  "makhmaria",
  "packaging",
  "container",
  "oil",
  "فرنسي",
  "شرقي",
  "الجسم",
  "الأصلي",
  "اصلي",
  "مسك",
  "كريم",
  "كريمات",
  "مخمريه",
  "مخمريات",
  "تغليف",
  "زيت",
]);

/**
 * Normalize a user-provided ready-product category without discarding Arabic
 * or other Unicode letters. The returned key is stable for filtering in POS.
 */
export function normalizeCustomProductCategory(value) {
  const name = String(value || "").trim().replace(/\s+/g, " ");
  const key = name
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

  return {
    name,
    key,
    valid: name.length >= 2 && name.length <= 32 && Boolean(key),
    reserved: RESERVED_CATEGORY_KEYS.has(key),
  };
}

/**
 * Sales categories are derived from active ready-product documents. No extra
 * collection, migration, or Firestore write permission is introduced.
 */
export function getCustomProductCategories(products = [], locale = "en") {
  const categories = new Map();

  for (const product of products || []) {
    if (
      product?.isArchived === true ||
      product?.archived === true ||
      String(product?.status || "").trim().toLowerCase() === "archived" ||
      String(product?.type || "").toLocaleLowerCase() !== "product" ||
      !product?.customCategoryKey ||
      !product?.customCategoryName
    ) {
      continue;
    }

    const key = String(product.customCategoryKey);
    if (!categories.has(key)) {
      categories.set(key, {
        key,
        name: String(product.customCategoryName),
      });
    }
  }

  return [...categories.values()].sort((a, b) =>
    a.name.localeCompare(b.name, locale)
  );
}
