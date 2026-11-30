const test = require("node:test");
const assert = require("node:assert/strict");
const { HttpsError } = require("firebase-functions/v2/https");
const { resolveCanonicalItem } = require("../utils/salesPricing");

function buildFrenchBoxFixture({
  oilPrice = 0,
  boxSellingPrice = null,
  boxPrice = 1650,
} = {}) {
  const oil = {
    id: "french-oil-black-onyx",
    name: "Black Onyx",
    category: "French",
    type: "oil",
    sellingPrice: oilPrice,
    cost: 0,
  };
  const box = {
    id: "forever-box",
    name: "Forever Box",
    type: "container",
    subCategory: "box",
    sellingPrice: boxSellingPrice,
    price: boxPrice,
    cost: 0,
  };
  const catalog = {
    products: new Map([[oil.id, oil], [box.id, box]]),
    pricing: [],
  };
  const item = {
    id: oil.id,
    name: oil.name,
    category: oil.category,
    type: oil.type,
    containerType: "box",
    containerId: box.id,
    containerName: box.name,
    size: box.name,
    qty: 1,
    price: 1650,
    unitPrice: 1650,
    oilComponents: [{ oilId: oil.id, oilName: oil.name, quantityML: 100 }],
  };
  return { item, catalog };
}

test("French box sale uses the selected box sellingPrice, not the oil price", () => {
  const { item, catalog } = buildFrenchBoxFixture({
    oilPrice: 0,
    boxSellingPrice: 1650,
    boxPrice: 1400,
  });

  const resolved = resolveCanonicalItem(item, catalog);
  assert.equal(resolved.price, 1650);
});

test("French box sale falls back to the selected box legacy price field", () => {
  const { item, catalog } = buildFrenchBoxFixture({
    oilPrice: 5000,
    boxSellingPrice: null,
    boxPrice: 1650,
  });

  const resolved = resolveCanonicalItem(item, catalog);
  assert.equal(resolved.price, 1650);
});

test("French box sale is rejected when the selected box has no valid price", () => {
  const { item, catalog } = buildFrenchBoxFixture({
    oilPrice: 5000,
    boxSellingPrice: null,
    boxPrice: 0,
  });

  assert.throws(
    () => resolveCanonicalItem(item, catalog),
    (error) => error instanceof HttpsError && /Selected box has no valid selling price/.test(error.message),
  );
});

test("French box sale prefers sellingPrice over legacy price", () => {
  const { item, catalog } = buildFrenchBoxFixture({
    oilPrice: 0,
    boxSellingPrice: 1650,
    boxPrice: 1200,
  });

  const resolved = resolveCanonicalItem(item, catalog);
  assert.equal(resolved.price, 1650);
});
