"use strict";

function toQuantityMap(items, { existing = false } = {}) {
  const quantities = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const productId = typeof item?.productId === "string" ? item.productId.trim() : "";
    const quantity = Number(item?.quantity);
    if (!productId || productId.includes("/") || !Number.isFinite(quantity) || quantity < 0 || (!existing && quantity <= 0)) {
      throw new TypeError("Purchase items contain an invalid product or quantity");
    }
    quantities.set(productId, (quantities.get(productId) || 0) + quantity);
  }
  return quantities;
}

function buildPurchaseQuantityChanges(existingItems, nextItems) {
  const oldQuantities = toQuantityMap(existingItems, { existing: true });
  const newQuantities = toQuantityMap(nextItems);
  const productIds = [...new Set([...oldQuantities.keys(), ...newQuantities.keys()])];

  return productIds
    .map((productId) => {
      const oldQuantity = oldQuantities.get(productId) || 0;
      const newQuantity = newQuantities.get(productId) || 0;
      return {
        productId,
        oldQuantity,
        newQuantity,
        delta: newQuantity - oldQuantity,
      };
    })
    .filter((change) => change.delta !== 0);
}

module.exports = {
  buildPurchaseQuantityChanges,
};
