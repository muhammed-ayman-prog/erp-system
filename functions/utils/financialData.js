const ITEM_COST_FIELDS = [
  "oilCostPerML",
  "oilCost",
  "containerCost",
  "overheadCost",
  "unitCost",
  "profit",
  "margin",
  "cost",
  "costPrice",
];

function stripCostFromComponents(components) {
  if (!Array.isArray(components)) return [];
  return components.map((component) => {
    if (!component || typeof component !== "object") return component;
    const safe = { ...component };
    delete safe.costPerML;
    delete safe.cost;
    return safe;
  });
}

function toPublicSaleItem(item) {
  const safe = { ...(item || {}) };
  for (const field of ITEM_COST_FIELDS) delete safe[field];
  safe.oilComponents = stripCostFromComponents(safe.oilComponents);
  return safe;
}

function toPrivateSaleFinancials(items, totals = {}) {
  return {
    items: Array.isArray(items) ? items.map((item) => ({ ...item })) : [],
    totalCost: Number(totals.totalCost) || 0,
    totalProfit: Number(totals.totalProfit) || 0,
    overallMargin: Number(totals.overallMargin) || 0,
  };
}

function toPublicReturnRecord(record) {
  const safe = { ...(record || {}) };
  for (const field of ITEM_COST_FIELDS) delete safe[field];
  safe.oilComponents = stripCostFromComponents(safe.oilComponents);
  return safe;
}

function toPrivateReturnedItemCost(record) {
  const source = record || {};
  return {
    unitCost: Number(source.unitCost) || 0,
    oilCost: Number(source.oilCost) || 0,
    oilCostPerML: Number(source.oilCostPerML) || 0,
    containerCost: Number(source.containerCost) || 0,
    overheadCost: Number(source.overheadCost) || 0,
    cost: Number(source.cost) || 0,
    costPrice: Number(source.costPrice) || 0,
    profit: Number(source.profit) || 0,
    margin: Number(source.margin) || 0,
    oilComponents: Array.isArray(source.oilComponents)
      ? source.oilComponents.map((component) => ({ ...component }))
      : [],
  };
}

module.exports = {
  ITEM_COST_FIELDS,
  stripCostFromComponents,
  toPublicSaleItem,
  toPrivateSaleFinancials,
  toPublicReturnRecord,
  toPrivateReturnedItemCost,
};
