const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");

function loadTranslations(relativePath) {
  const filePath = path.join(root, relativePath);
  const source = fs.readFileSync(filePath, "utf8")
    .replace(/export\s+const\s+translations\s*=/, "const translations =");

  const context = {};
  vm.runInNewContext(`${source}\nglobalThis.__translations = translations;`, context, {
    filename: relativePath,
    timeout: 1500,
  });

  if (!context.__translations || typeof context.__translations !== "object") {
    throw new Error(`Could not load translations from ${relativePath}`);
  }

  return context.__translations;
}

function flatten(value, prefix = "", output = {}) {
  for (const [key, child] of Object.entries(value || {})) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object" && !Array.isArray(child)) {
      flatten(child, next, output);
    } else {
      output[next] = child;
    }
  }
  return output;
}

function collectConstantValues(relativePath, pattern) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  return new Set([...source.matchAll(pattern)].map((match) => match[1]));
}

function assertSameKeys(referenceName, reference, candidateName, candidate) {
  const expected = new Set(Object.keys(reference));
  const actual = new Set(Object.keys(candidate));
  const missing = [...expected].filter((key) => !actual.has(key));
  const extra = [...actual].filter((key) => !expected.has(key));

  if (missing.length || extra.length) {
    const lines = [
      `${candidateName} does not match ${referenceName}.`,
      missing.length ? `Missing (${missing.length}): ${missing.join(", ")}` : "",
      extra.length ? `Extra (${extra.length}): ${extra.join(", ")}` : "",
    ].filter(Boolean);
    throw new Error(lines.join("\n"));
  }
}

function assertRequiredKeys(dictionary, keys, label) {
  const missing = [...keys].filter((key) => dictionary[key] === undefined);
  if (missing.length) {
    throw new Error(`${label} missing keys: ${missing.join(", ")}`);
  }
}

const arabic = loadTranslations("src/i18n/ar.js").ar;
const english = loadTranslations("src/i18n/en.js").en;
const aggregate = loadTranslations("src/i18n.js");

if (!arabic || !english || !aggregate.ar || !aggregate.en) {
  throw new Error("One or more locale dictionaries are missing.");
}

const flatAr = flatten(arabic);
const flatEn = flatten(english);
const flatAggregateAr = flatten(aggregate.ar);
const flatAggregateEn = flatten(aggregate.en);

assertSameKeys("Arabic runtime dictionary", flatAr, "English runtime dictionary", flatEn);
assertSameKeys("Arabic runtime dictionary", flatAr, "Aggregate Arabic dictionary", flatAggregateAr);
assertSameKeys("English runtime dictionary", flatEn, "Aggregate English dictionary", flatAggregateEn);

for (const [label, dictionary] of [
  ["Arabic", flatAr],
  ["English", flatEn],
]) {
  const invalid = Object.entries(dictionary)
    .filter(([, value]) => value === "" || value === null || value === undefined);
  if (invalid.length) {
    throw new Error(`${label} dictionary contains ${invalid.length} empty values.`);
  }
}

const actionConstants = collectConstantValues(
  "src/constants/logActions.js",
  /^\s*([A-Z][A-Z0-9_]+):\s*"\1"/gm
);
const backendActions = new Set();
for (const relativePath of [
  "functions/index.js",
  "functions/branches.js",
  "functions/purchases.js",
  "functions/sales.js",
  "functions/transfers.js",
  "functions/waste.js",
]) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  for (const match of source.matchAll(/\baction\s*:\s*"([A-Z][A-Z0-9_]+)"/g)) {
    backendActions.add(match[1]);
  }
}
const allActions = new Set([...actionConstants, ...backendActions]);
assertRequiredKeys(
  flatten(arabic.logs?.logActions || {}),
  allActions,
  "Arabic audit action translations"
);
assertRequiredKeys(
  flatten(english.logs?.logActions || {}),
  allActions,
  "English audit action translations"
);

const requiredAuditModules = [
  "Auth",
  "Users",
  "Customers",
  "Sales",
  "Returns",
  "Inventory",
  "Products",
  "Pricing",
  "Purchases",
  "Expenses",
  "Waste",
  "Branches",
  "Daily Closing",
  "DailyClosing",
  "Reports",
  "Operations",
  "Settings",
  "System",
  "Targets",
  "Finance",
];
assertRequiredKeys(
  arabic.logs?.modules || {},
  requiredAuditModules,
  "Arabic audit module translations"
);
assertRequiredKeys(
  english.logs?.modules || {},
  requiredAuditModules,
  "English audit module translations"
);

const requiredAuditDetailFields = [
  "allocatedDiscount",
  "amount",
  "bonuses",
  "branchDailyTargets",
  "branchIds",
  "businessDate",
  "cancelReason",
  "cancellationReason",
  "cancelledAmount",
  "cancelledBy",
  "cancelledByName",
  "category",
  "changedItemsCount",
  "customerStatsReversed",
  "customerUpdated",
  "discount",
  "employee",
  "employeeId",
  "exchangeCount",
  "exchangeDifference",
  "expectedCash",
  "expectedInstapay",
  "expectedVisa",
  "expenses",
  "grossRefundAmount",
  "invoiceCancellationRefundCash",
  "invoiceCancellationRefundInstapay",
  "invoiceCancellationRefundVisa",
  "invoiceCancellationRefunds",
  "invoiceDiscount",
  "invoiceNumber",
  "invoices",
  "itemCount",
  "itemDiscountTotal",
  "items",
  "itemsCount",
  "loans",
  "newItemCount",
  "newStatus",
  "note",
  "oldItemCount",
  "oldStatus",
  "operation",
  "operationId",
  "passwordChangeRequired",
  "paymentMethod",
  "payments",
  "productId",
  "quantity",
  "recordType",
  "refundAmount",
  "refundedItems",
  "refunds",
  "reopenedClosingCount",
  "replacementAmount",
  "replacementInvoiceId",
  "replacementItemsCount",
  "resetMode",
  "returnAmount",
  "returnedItemsCount",
  "sourceInvoiceNumber",
  "status",
  "subtotal",
  "total",
  "totalQuantity",
  "totalSales",
  "updatedFields",
  "verificationRequired",
  "version"
];
assertRequiredKeys(
  arabic.logs?.detailFields || {},
  requiredAuditDetailFields,
  "Arabic audit detail-field translations"
);
assertRequiredKeys(
  english.logs?.detailFields || {},
  requiredAuditDetailFields,
  "English audit detail-field translations"
);

const dynamicTranslationPaths = [
  "roles.owner",
  "roles.manager",
  "roles.seller",
  "roles.supervisor",
  "roles.branchManager",
  "roles.assistantManager",
  "roles.sales",
  "customer.new",
  "customer.loyal",
  "customer.vip",
  "customer.elite",
  "returns.refund",
  "returns.exchange",
  "waste.types.tester",
  "waste.types.atasheh",
  "waste.types.damage",
  "waste.types.other",
  "branchNames.abbasAkkad1",
  "branchNames.abbasAkkad2",
  "branchNames.abbasAkkad3",
  "branchNames.cityStars",
  "branchNames.cityStars2",
  "branchNames.elObour",
  "branchNames.elRehab",
  "branchNames.madinty",
  "payment.cash",
  "payment.visa",
  "payment.instapay",
  "payment.exchange",
  "payment.mixed",
  "payment.split",
  "dashboard.executive.paymentCash",
  "dashboard.executive.paymentVisa",
  "dashboard.executive.paymentInstapay",
];
assertRequiredKeys(flatAr, dynamicTranslationPaths, "Arabic dynamic translation paths");
assertRequiredKeys(flatEn, dynamicTranslationPaths, "English dynamic translation paths");

const purchaseTimelineSource = fs.readFileSync(
  path.join(root, "src/features/purchases/history/components/PurchaseMovementTimeline.jsx"),
  "utf8"
);
const purchaseTimelineKeys = new Set(
  [...purchaseTimelineSource.matchAll(/\bt\(\s*["\'](purchaseMovement\.[^"\']+)["\']\s*\)/g)]
    .map((match) => match[1])
);
assertRequiredKeys(flatAr, purchaseTimelineKeys, "Arabic purchase movement timeline translations");
assertRequiredKeys(flatEn, purchaseTimelineKeys, "English purchase movement timeline translations");

console.log(`i18n check passed: ${Object.keys(flatAr).length} matching keys in Arabic, English, and aggregate dictionaries.`);
console.log(`Audit coverage passed: ${allActions.size} action codes and ${requiredAuditModules.length} module identifiers.`);
console.log(`Purchase movement timeline coverage passed: ${purchaseTimelineKeys.size} component translation keys.`);
