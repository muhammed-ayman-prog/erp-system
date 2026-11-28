const test = require("node:test");
const assert = require("node:assert/strict");
const {
  toPublicSaleItem,
  toPrivateSaleFinancials,
  toPublicReturnRecord,
  toPrivateReturnedItemCost,
} = require("../utils/financialData");

test("public sale item omits all cost and margin fields", () => {
  const safe = toPublicSaleItem({
    id: "p1",
    price: 100,
    unitCost: 35,
    profit: 65,
    margin: 65,
    oilComponents: [{ oilId: "o1", quantityML: 5, costPerML: 2, cost: 10 }],
  });
  assert.equal(safe.price, 100);
  assert.equal("unitCost" in safe, false);
  assert.equal("profit" in safe, false);
  assert.equal("margin" in safe, false);
  assert.equal("costPerML" in safe.oilComponents[0], false);
  assert.equal("cost" in safe.oilComponents[0], false);
});

test("private sale financial snapshot keeps canonical cost details", () => {
  const snapshot = toPrivateSaleFinancials([{ unitCost: 35, profit: 65 }], {
    totalCost: 35,
    totalProfit: 65,
    overallMargin: 65,
  });
  assert.equal(snapshot.items[0].unitCost, 35);
  assert.equal(snapshot.totalCost, 35);
  assert.equal(snapshot.totalProfit, 65);
});

test("public return records hide component cost snapshots", () => {
  const safe = toPublicReturnRecord({
    oilComponents: [{ oilId: "o1", quantityML: 5, costPerML: 2, cost: 10 }],
  });
  assert.equal(safe.oilComponents[0].quantityML, 5);
  assert.equal("costPerML" in safe.oilComponents[0], false);
  assert.equal("cost" in safe.oilComponents[0], false);
});

test("returned-item cost snapshots retain only private financial fields", () => {
  const snapshot = toPrivateReturnedItemCost({
    unitCost: 15,
    oilCost: 10,
    oilCostPerML: 2,
    containerCost: 5,
    oilComponents: [{ oilId: "o1", quantityML: 5, costPerML: 2, cost: 10 }],
  });
  assert.equal(snapshot.unitCost, 15);
  assert.equal(snapshot.oilComponents[0].cost, 10);
});


test("public return records strip top-level cost and profit fields", () => {
  const safe = toPublicReturnRecord({
    price: 100,
    cost: 25,
    costPrice: 20,
    unitCost: 30,
    profit: 70,
    margin: 70,
  });
  assert.equal(safe.price, 100);
  for (const field of ["cost", "costPrice", "unitCost", "profit", "margin"]) {
    assert.equal(field in safe, false);
  }
});
