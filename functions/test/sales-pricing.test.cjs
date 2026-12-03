const test = require("node:test");
const assert = require("node:assert/strict");
const { applyCanonicalPricing, resolveCanonicalItem, isProductArchived } = require("../utils/salesPricing");

function makeCatalog(products, pricing) {
  return {
    products: new Map(Object.entries(products).map(([id, product]) => [id, { id, ...product }])),
    pricing,
  };
}

test("French bottle price and costs are resolved from canonical catalogue records", () => {
  const catalog = makeCatalog({
    frenchOil: { name: "French Oil", type: "oil", category: "French", costPrice: 1.5 },
    bottle50: { name: "50 ML Bottle", type: "container", category: "container", costPrice: 2 },
  }, [
    { category: "french", container: "bottle", size: "50 ml", price: 500 },
  ]);
  const item = {
    id: "frenchOil",
    name: "Forged client name",
    containerType: "bottle",
    containerId: "bottle50",
    size: "50 ML",
    qty: 1,
    price: 500,
    oilComponents: [{ oilId: "frenchOil", quantityML: 20, costPerML: 999, cost: 999 }],
  };

  const [resolved] = applyCanonicalPricing([item], catalog);
  assert.equal(resolved.name, "French Oil");
  assert.equal(resolved.price, 500);
  assert.equal(resolved.oilCost, 30);
  assert.equal(resolved.containerCost, 2);
  assert.equal(resolved.unitCost, 32);
});

test("Oriental A box price includes the configured grade extra", () => {
  const catalog = makeCatalog({
    orientalOil: { name: "Oriental A", type: "oil", category: "Oriental-A", costPrice: 2 },
    box100: { name: "100 ML Box", type: "container", price: 700, costPrice: 15 },
  }, [
    { category: "box_extra", grade: "A", price: 100 },
  ]);
  const [resolved] = applyCanonicalPricing([{
    id: "orientalOil",
    containerType: "box",
    containerId: "box100",
    size: "100 ml",
    qty: 1,
    price: 800,
    oilComponents: [{ oilId: "orientalOil", quantityML: 100 }],
  }], catalog);

  assert.equal(resolved.price, 800);
  assert.equal(resolved.oilCost, 200);
  assert.equal(resolved.containerCost, 15);
});

test("tampered client price is rejected", () => {
  const catalog = makeCatalog({
    frenchOil: { name: "French Oil", type: "oil", category: "French", costPrice: 1 },
    bottle50: { name: "50 ML Bottle", type: "container", category: "container", costPrice: 2 },
  }, [
    { category: "french", container: "bottle", size: "50 ml", price: 500 },
  ]);
  assert.throws(() => applyCanonicalPricing([{
    id: "frenchOil",
    containerType: "bottle",
    containerId: "bottle50",
    size: "50 ml",
    qty: 1,
    price: 1,
    oilComponents: [{ oilId: "frenchOil", quantityML: 20 }],
  }], catalog), /cart price has changed/i);
});

test("missing product or pricing configuration fails closed", () => {
  const catalog = makeCatalog({}, []);
  assert.throws(() => resolveCanonicalItem({
    id: "missing",
    containerType: "bottle",
    qty: 1,
    price: 10,
  }, catalog), /unavailable/i);
});


test("legacy archived flags are consistently blocked by server-side POS pricing", () => {
  for (const marker of [
    { isArchived: true },
    { archived: true },
    { status: "archived" },
  ]) {
    assert.equal(isProductArchived(marker), true);
    const catalog = makeCatalog({ product: { name: "Legacy Product", type: "oil", category: "French", ...marker } }, []);
    assert.throws(() => resolveCanonicalItem({ id: "product", containerType: "oil", selectedMl: 10 }, catalog), /unavailable/i);
  }
  assert.equal(isProductArchived({ isArchived: false, archived: false, status: "active" }), false);
});
