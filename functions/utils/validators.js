const { HttpsError } = require("firebase-functions/v2/https");

function validateBranch(branchId) {
  if (
    typeof branchId !== "string" ||
    !branchId.trim() ||
    branchId !== branchId.trim() ||
    branchId.includes("/") ||
    ["all", "__all_assigned__"].includes(branchId)
  ) {
    throw new HttpsError("invalid-argument", "A concrete branch is required");
  }
}

function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    throw new HttpsError("invalid-argument", "Items are required");
  }

  const ids = new Set();

  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new HttpsError("invalid-argument", "Invalid purchase item");
    }

    if (
      typeof item.productId !== "string" ||
      !item.productId.trim() ||
      item.productId !== item.productId.trim() ||
      item.productId.includes("/") ||
      item.productId.length > 1500
    ) {
      throw new HttpsError("invalid-argument", "Product is required");
    }

    const quantity = Number(item.quantity);
    if (
      !["number", "string"].includes(typeof item.quantity) ||
      (typeof item.quantity === "string" && !item.quantity.trim()) ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > 1_000_000_000
    ) {
      throw new HttpsError("invalid-argument", "Invalid quantity");
    }

    if (ids.has(item.productId)) {
      throw new HttpsError("invalid-argument", "Duplicate product");
    }

    ids.add(item.productId);
  }
}

module.exports = { validateBranch, validateItems };
