const normalizeMuskType = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^musk[_-]/, "")
    .replace(/[^\p{L}\p{N}]+/gu, "_")
    .replace(/^_+|_+$/g, "");

export const isArchivedProduct = (product) => Boolean(
  product?.isArchived === true ||
  product?.archived === true ||
  String(product?.status || "").trim().toLowerCase() === "archived"
);

/**
 * Pricing rows for musk are shared by all products of the same musk type and
 * therefore usually do not contain productId. Only expose a shared musk price
 * while at least one active product still uses that musk type.
 */
export function getActiveMuskPricingTypes(products = []) {
  const activeTypes = new Set();

  for (const product of products || []) {
    if (!product || isArchivedProduct(product)) continue;

    const category = [product.oilCategory, product.category, product.subCategory]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    const isMusk =
      Boolean(product.muskType) ||
      category.includes("musk") ||
      category.includes("مسك");

    if (!isMusk) continue;

    // Legacy musk products without an explicit muskType use Tahara in POS.
    const type = normalizeMuskType(
      product.muskType || product.pricingTier || "tahara"
    );
    if (type) activeTypes.add(type);
  }

  return activeTypes;
}

/**
 * Keep product-linked pricing only for active products. Shared musk pricing
 * remains visible only when its type is used by at least one active product.
 * Other generic pricing records retain their existing behavior.
 */
export function shouldShowPricingRecord(
  pricingItem,
  productsById = new Map(),
  activeMuskTypes = new Set()
) {
  if (pricingItem?.productId) {
    const product = productsById.get(pricingItem.productId);
    return Boolean(product) && !isArchivedProduct(product);
  }

  const category = String(pricingItem?.category || "").trim().toLowerCase();
  if (category.startsWith("musk_") || category.startsWith("musk-")) {
    const type = normalizeMuskType(category);
    return activeMuskTypes.has(type);
  }

  return true;
}
