const { HttpsError } = require("firebase-functions/v2/https");

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const normalize = (value) => String(value ?? "").toLowerCase().replace(/\s+/g, "").trim();
const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};
const isProductArchived = (product) => Boolean(
  product?.isArchived === true ||
  product?.archived === true ||
  String(product?.status || "").trim().toLowerCase() === "archived"
);

function getGrade(product) {
  const source = `${product?.category || ""} ${product?.pricingTier || ""}`.toLowerCase();
  if (/(^|[^a-z])a([^a-z]|$)|-a\b/.test(source)) return "A";
  if (/(^|[^a-z])b([^a-z]|$)|-b\b/.test(source)) return "B";
  if (/(^|[^a-z])c([^a-z]|$)|-c\b/.test(source)) return "C";
  return null;
}

function findPricing(pricingRows, predicate, label) {
  const found = pricingRows.find(predicate);
  const price = toNumber(found?.price);
  if (!found || price <= 0) throw new HttpsError("failed-precondition", `A valid ${label} price is not configured`);
  return price;
}

function getRecordCost(product) {
  const cost = toNumber(product?.cost ?? product?.costPrice);
  if (cost < 0) throw new HttpsError("failed-precondition", "Product cost configuration is invalid");
  return cost;
}

function resolveCanonicalItem(item, catalog) {
  if (item.isReturned) return item;
  const product = catalog.products.get(String(item.id));
  if (!product || isProductArchived(product)) throw new HttpsError("failed-precondition", `Product ${item.id} is unavailable`);

  const category = String(product.category || "").toLowerCase();
  const containerType = String(item.containerType || "").toLowerCase().trim();
  const grade = getGrade(product);
  const size = normalize(item.size);
  let price = 0;
  let pricePerMl = 0;
  let oilCost = 0;
  let containerCost = 0;
  let normalizedComponents = [];

  const isMusk = category.includes("musk") || String(product.subCategory || "").toLowerCase() === "musk" || Boolean(product.muskType);
  const isFrench = category.includes("french");
  const isOriental = category.includes("oriental");
  const isReady = ["product", "original"].includes(String(product.type || "").toLowerCase()) || ["ready", "original", "cream", "مخمرية"].includes(containerType);

  if (isReady) {
    price = toNumber(product.sellingPrice ?? product.price);
    if (price <= 0) throw new HttpsError("failed-precondition", `A valid selling price is not configured for ${product.name || item.id}`);
    containerCost = getRecordCost(product);
  } else if (containerType === "oil") {
    if (isFrench) {
      pricePerMl = findPricing(catalog.pricing, (row) => row.category === "french_oil", "French oil");
    } else if (isOriental && grade) {
      pricePerMl = findPricing(catalog.pricing, (row) => row.category === "oriental_oil" && String(row.grade).toUpperCase() === grade, `Oriental ${grade} oil`);
    } else if (isMusk) {
      pricePerMl = findPricing(catalog.pricing, (row) => row.category === "oriental_oil" && String(row.grade).toUpperCase() === "B", "Musk oil");
    } else {
      throw new HttpsError("failed-precondition", "This product cannot be sold as pure oil");
    }
    const ml = toNumber(item.selectedMl ?? item.oilQty);
    if (ml <= 0 || ml > 10000) throw new HttpsError("invalid-argument", "Invalid pure-oil quantity");
    price = roundMoney(pricePerMl * ml);
    oilCost = roundMoney(getRecordCost(product) * ml);
  } else {
    const normalizeContainer = (value) => String(value || "").toLowerCase().trim();
    if (containerType === "box") {
      const container = item.containerId ? catalog.products.get(String(item.containerId)) : null;
      if (!container || isProductArchived(container)) throw new HttpsError("failed-precondition", "Selected box/container is unavailable");
      // The selected container record is the authoritative base price for every box.
      // The previous French-only branch read the oil product's price instead, while
      // the sales UI displays the selected box's price. This caused valid French box
      // sales to fail server-side with "Selected box has no valid selling price".
      const basePrice = toNumber(container.sellingPrice ?? container.price);
      if (basePrice <= 0) throw new HttpsError("failed-precondition", "Selected box has no valid selling price");
      const extraGrade = isMusk ? "B" : isOriental ? grade : null;
      const extra = extraGrade
        ? findPricing(catalog.pricing, (row) => row.category === "box_extra" && String(row.grade).toUpperCase() === extraGrade, `Grade ${extraGrade} box extra`)
        : 0;
      price = roundMoney(basePrice + extra);
      containerCost = getRecordCost(container);
    } else {
      const targetCategory = isFrench ? "french" : "oriental";
      const targetGrade = isMusk ? "B" : grade;
      if (!isFrench && !isOriental && !isMusk) throw new HttpsError("failed-precondition", "Unsupported product category for this container");
      price = findPricing(catalog.pricing, (row) =>
        row.category === targetCategory &&
        (targetCategory !== "oriental" || String(row.grade).toUpperCase() === targetGrade) &&
        normalizeContainer(row.container) === containerType &&
        normalize(row.size) === size,
      `${targetCategory} ${containerType} ${item.size}`);
      const container = item.containerId ? catalog.products.get(String(item.containerId)) : null;
      if (container) containerCost = getRecordCost(container);
    }

    const rawComponents = Array.isArray(item.oilComponents) && item.oilComponents.length
      ? item.oilComponents
      : [{ oilId: item.oilId || item.id, oilName: item.oilName || product.name, quantityML: item.oilQty }];
    if (!rawComponents.length || rawComponents.length > 2) throw new HttpsError("invalid-argument", "Invalid oil composition");
    const seen = new Set();
    normalizedComponents = rawComponents.map((component) => {
      const oilId = String(component.oilId || component.id || "").trim();
      const quantityML = toNumber(component.quantityML ?? component.oilQty);
      if (!oilId || oilId.includes("/") || quantityML <= 0 || quantityML > 10000 || seen.has(oilId)) {
        throw new HttpsError("invalid-argument", "Invalid or duplicate oil component");
      }
      seen.add(oilId);
      const oilProduct = catalog.products.get(oilId);
      if (!oilProduct || isProductArchived(oilProduct)) throw new HttpsError("failed-precondition", "An oil component is unavailable");
      const costPerML = getRecordCost(oilProduct);
      oilCost += costPerML * quantityML;
      return {
        oilId,
        oilName: String(oilProduct.name || component.oilName || ""),
        oilCategory: String(oilProduct.category || ""),
        quantityML,
        costPerML,
        cost: roundMoney(costPerML * quantityML),
      };
    });
    oilCost = roundMoney(oilCost);
  }

  const ml = containerType === "oil" ? toNumber(item.selectedMl ?? item.oilQty) : 0;
  const qty = toNumber(item.qty || 1);
  const unitCost = roundMoney(oilCost + containerCost);
  const profit = roundMoney(price - unitCost);
  const canonical = {
    ...item,
    name: String(product.name || item.name || ""),
    category: String(product.category || ""),
    subCategory: String(product.subCategory || ""),
    type: String(product.type || ""),
    price,
    unitPrice: price,
    pricePerMl: containerType === "oil" ? pricePerMl : 0,
    oilCostPerML: containerType === "oil" ? getRecordCost(product) : (normalizedComponents[0]?.costPerML || 0),
    oilCost,
    oilComponents: normalizedComponents,
    containerCost,
    overheadCost: 0,
    unitCost,
    profit,
    margin: price > 0 ? Number(((profit / price) * 100).toFixed(2)) : 0,
    selectedMl: containerType === "oil" ? ml : item.selectedMl,
  };

  if (containerType !== "oil" && normalizedComponents.length) {
    const baseOilQty = normalizedComponents.reduce((sum, component) => sum + component.quantityML, 0);
    canonical.oilQty = baseOilQty;
    canonical.oilQtyML = baseOilQty;
  }
  if (!Number.isFinite(qty) || qty <= 0) throw new HttpsError("invalid-argument", "Invalid item quantity");
  return canonical;
}

async function loadSaleCatalog(db, cart) {
  const ids = new Set();
  for (const item of cart) {
    if (item.id) ids.add(String(item.id));
    if (item.containerId) ids.add(String(item.containerId));
    for (const component of (Array.isArray(item.oilComponents) ? item.oilComponents : [])) {
      const id = component?.oilId || component?.id;
      if (id) ids.add(String(id));
    }
    if (item.oilId) ids.add(String(item.oilId));
  }
  const refs = [...ids].map((id) => db.collection("products").doc(id));
  const snapshots = refs.length ? await db.getAll(...refs) : [];
  const costRefs = [...ids].map((id) => db.collection("productCosts").doc(id));
  const costSnapshots = costRefs.length ? await db.getAll(...costRefs) : [];
  const productCosts = new Map();
  costSnapshots.forEach((snapshot) => {
    if (snapshot.exists) productCosts.set(snapshot.id, snapshot.data() || {});
  });
  const products = new Map();
  snapshots.forEach((snapshot) => {
    if (snapshot.exists) {
      const productData = snapshot.data() || {};
      const { cost: _legacyCost, costPrice: _legacyCostPrice, ...publicProductData } = productData;
      const securedCost = productCosts.get(snapshot.id) || {};
      products.set(snapshot.id, {
        id: snapshot.id,
        ...publicProductData,
        ...(Object.prototype.hasOwnProperty.call(securedCost, "cost") ? { cost: securedCost.cost } : {}),
        ...(Object.prototype.hasOwnProperty.call(securedCost, "costPrice") ? { costPrice: securedCost.costPrice } : {}),
      });
    }
  });
  const pricingSnapshot = await db.collection("pricing").get();
  const pricing = pricingSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  return { products, pricing };
}

function applyCanonicalPricing(cart, catalog) {
  return cart.map((item) => {
    if (item.isReturned) return item;
    const resolved = resolveCanonicalItem(item, catalog);
    const priceField = String(item.containerType || "").toLowerCase() === "oil" ? "pricePerMl" : "price";
    const submitted = toNumber(item[priceField]);
    const authoritative = toNumber(resolved[priceField]);
    if (Math.abs(roundMoney(submitted) - roundMoney(authoritative)) > 0.02) {
      throw new HttpsError("failed-precondition", "The cart price has changed. Refresh the product and try again.");
    }
    return resolved;
  });
}

module.exports = { loadSaleCatalog, applyCanonicalPricing, resolveCanonicalItem, isProductArchived, roundMoney };
