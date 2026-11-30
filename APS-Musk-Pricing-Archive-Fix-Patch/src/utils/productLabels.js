const PRODUCT_TYPE_KEYS = {
  oil: "products.types.oil",
  "raw-oil": "products.pureOil",
  "pure-oil": "products.pureOil",
  "زيت-خام": "products.pureOil",
  container: "products.types.container",
  original: "products.types.original",
  product: "products.types.product",
  packaging: "products.types.packaging",
};

const PRODUCT_CATEGORY_KEYS = {
  ...PRODUCT_TYPE_KEYS,
  french: "products.oilCategories.french",
  oriental: "products.oilCategories.oriental",
  "oriental-a": "products.pricing.orientalA",
  "oriental-b": "products.pricing.orientalB",
  "oriental-c": "products.pricing.orientalC",
  musk: "products.oilCategories.musk",
  body: "products.body",
  cream: "products.subCategories.cream",
  makhmaria: "products.subCategories.makhmaria",
  bottle: "products.subCategories.bottle",
  "زجاجة": "products.subCategories.bottle",
  box: "products.subCategories.box",
  "بوكس": "products.subCategories.box",
  "علبة": "products.subCategories.box",
  sample: "products.subCategories.sample",
  samples: "products.subCategories.sample",
  "عينة": "products.subCategories.sample",
  "تولات": "products.subCategories.sample",
  tahara: "products.pricing.tahara",
  rumman: "products.pricing.rumman",
  crystal: "products.pricing.crystal",
  "musk-tahara": "products.pricing.muskTahara",
  "musk-rumman": "products.pricing.muskRumman",
  "musk-crystal": "products.pricing.muskCrystal",
  "half-tola": "products.pricing.halfTola",
  tola: "products.pricing.tola",
  ready: "products.ready",
  "جاهز": "products.ready",
  "أوريجنال": "products.types.original",
  "اوريجنال": "products.types.original",
  standard: "products.standard",
};

function normalizeProductValue(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "");
}

export function localizeProductType(value, t) {
  const normalized = normalizeProductValue(value);
  const key = PRODUCT_TYPE_KEYS[normalized];
  return key ? t(key) : (value || "—");
}

export function localizeProductCategory(value, t) {
  const normalized = normalizeProductValue(value);
  const key = PRODUCT_CATEGORY_KEYS[normalized];
  return key ? t(key) : (value || "—");
}
