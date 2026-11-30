const fs = require("node:fs");
const path = require("node:path");

const root = process.cwd();

function readFile(relativePath) {
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Required file not found: ${relativePath}`);
  }
  const original = fs.readFileSync(absolutePath, "utf8");
  const newline = original.includes("\r\n") ? "\r\n" : "\n";
  return { absolutePath, text: original.replace(/\r\n/g, "\n"), newline };
}

function replaceOnce(text, search, replacement, label) {
  const first = text.indexOf(search);
  if (first < 0) throw new Error(`Could not find expected code for: ${label}`);
  if (text.indexOf(search, first + search.length) >= 0) {
    throw new Error(`Found more than one match for: ${label}; no files were changed.`);
  }
  return text.slice(0, first) + replacement + text.slice(first + search.length);
}

function insertBeforeOnce(text, anchor, insertion, label) {
  const index = text.indexOf(anchor);
  if (index < 0) throw new Error(`Could not find insertion point for: ${label}`);
  if (text.indexOf(anchor, index + anchor.length) >= 0) {
    throw new Error(`Found more than one insertion point for: ${label}`);
  }
  return text.slice(0, index) + insertion + text.slice(index);
}

function writePrepared(files) {
  // All transformations are prepared and validated before the first write.
  for (const file of files) {
    const temporaryPath = `${file.absolutePath}.customer-phone-patch.tmp`;
    fs.writeFileSync(temporaryPath, file.text.replace(/\n/g, file.newline), "utf8");
    file.temporaryPath = temporaryPath;
  }
  for (const file of files) {
    fs.renameSync(file.temporaryPath, file.absolutePath);
  }
}

try {
  const hook = readFile("src/features/customers/hooks/useCustomerLookup.js");
  const sales = readFile("functions/sales.js");
  const index = readFile("functions/index.js");

  const requiredHelpers = [
    "src/utils/phone.js",
    "functions/utils/phone.js",
    "functions/test/customer-phone.test.cjs",
  ];
  for (const relativePath of requiredHelpers) {
    if (!fs.existsSync(path.join(root, relativePath))) {
      throw new Error(`Patch helper file is missing. Extract the complete ZIP first: ${relativePath}`);
    }
  }

  if (hook.text.includes("normalizeEgyptianPhone") || sales.text.includes("buildPhoneSearchCandidates") || index.text.includes("buildPhoneSearchCandidates")) {
    throw new Error("Customer phone lookup patch appears to be already applied. No files were changed.");
  }

  hook.text = replaceOnce(
    hook.text,
    'import { functions } from "../../../firebaseFunctions";\n',
    'import { functions } from "../../../firebaseFunctions";\nimport { normalizeEgyptianPhone, isValidEgyptianMobilePhone } from "../../../utils/phone";\n',
    "customer lookup helper import"
  );

  hook.text = replaceOnce(
    hook.text,
    `    const normalized = String(nextValue || "")\n      .replace(/\\s/g, "")\n      .replace(/^\\+2/, "")\n      .trim();\n    if (normalized.length < 10) setCustomerName("");`,
    `    const normalized = normalizeEgyptianPhone(nextValue);\n    if (!normalized) setCustomerName("");`,
    "phone setter normalization"
  );

  hook.text = replaceOnce(
    hook.text,
    `  const normalizedPhone = String(debouncedPhone || "")\n    .replace(/\\s/g, "")\n    .replace(/^\\+2/, "")\n    .trim();\n  const canLookupCustomer = normalizedPhone.length >= 10\n    && Boolean(branchId)\n    && !["all", "__all_assigned__"].includes(branchId);`,
    `  const normalizedPhone = normalizeEgyptianPhone(debouncedPhone);\n  const canLookupCustomer = isValidEgyptianMobilePhone(normalizedPhone)\n    && Boolean(branchId)\n    && !["all", "__all_assigned__"].includes(branchId);`,
    "debounced phone normalization"
  );

  hook.text = replaceOnce(
    hook.text,
    '        const response = await lookupCustomer({ phone: normalizedPhone, branchId });',
    '        const response = await lookupCustomer({ phone: debouncedPhone, branchId });',
    "preserve raw phone for legacy lookup candidates"
  );

  sales.text = insertBeforeOnce(
    sales.text,
    "exports.createSale =",
    'const { normalizeEgyptianPhone, normalizeCustomerPhone, buildPhoneSearchCandidates } = require("./utils/phone");\n\n',
    "sales phone helper import"
  );

  sales.text = replaceOnce(
    sales.text,
    '      const customerPhone = requiredString(payload.customerPhone, "customer phone", 40);',
    `      const customerPhoneInput = requiredString(payload.customerPhone, "customer phone", 40);\n      const customerPhoneSearchKey = normalizeEgyptianPhone(customerPhoneInput);\n      const customerPhone = normalizeCustomerPhone(customerPhoneInput);\n      const customerPhoneCandidates = buildPhoneSearchCandidates(customerPhoneInput);`,
    "sale customer phone validation"
  );

  sales.text = replaceOnce(
    sales.text,
    '      const phoneQuery = customersRef.where("phone", "==", customerPhone).limit(1);',
    `      const customerPhoneQueries = [\n        ...(customerPhoneSearchKey\n          ? [customersRef.where("phoneNormalized", "==", customerPhoneSearchKey).limit(5)]\n          : []),\n        ...(customerPhoneCandidates.length\n          ? [customersRef.where("phone", "in", customerPhoneCandidates).limit(10)]\n          : []),\n      ];`,
    "sale customer phone queries"
  );

  sales.text = replaceOnce(
    sales.text,
    '        const customerQuerySnap = await transaction.get(phoneQuery);',
    `        const customerQuerySnaps = await Promise.all(\n          customerPhoneQueries.map((phoneQuery) => transaction.get(phoneQuery))\n        );`,
    "transaction customer lookup"
  );

  sales.text = replaceOnce(
    sales.text,
    '        const customerDoc = customerQuerySnap.empty ? null : customerQuerySnap.docs[0];',
    `        const matchedCustomers = new Map();\n        for (const snapshot of customerQuerySnaps) {\n          for (const document of snapshot.docs) matchedCustomers.set(document.id, document);\n        }\n        if (matchedCustomers.size > 1) {\n          throw new HttpsError(\n            "failed-precondition",\n            "Multiple customer records use this phone number. Resolve duplicate customer records before completing this sale."\n          );\n        }\n        const customerDoc = matchedCustomers.values().next().value || null;`,
    "unique customer resolution"
  );

  sales.text = replaceOnce(
    sales.text,
    `        if (customerDoc) {\n          transaction.update(customerRef, {\n            name: customerName,\n            totalSpent: FieldValue.increment(totals.total),\n            ordersCount: FieldValue.increment(1),\n            lastPurchase: now,\n            lastPurchaseBusinessDate: businessDate,\n          });\n        } else {\n          transaction.set(customerRef, {\n            name: customerName,\n            phone: customerPhone,\n            totalSpent: totals.total,`,
    `        if (customerDoc) {\n          const customerUpdate = {\n            name: customerName,\n            totalSpent: FieldValue.increment(totals.total),\n            ordersCount: FieldValue.increment(1),\n            lastPurchase: now,\n            lastPurchaseBusinessDate: businessDate,\n          };\n          if (customerPhoneSearchKey) {\n            customerUpdate.phone = customerPhone;\n            customerUpdate.phoneNormalized = customerPhoneSearchKey;\n          }\n          transaction.update(customerRef, customerUpdate);\n        } else {\n          transaction.set(customerRef, {\n            name: customerName,\n            phone: customerPhone,\n            ...(customerPhoneSearchKey ? { phoneNormalized: customerPhoneSearchKey } : {}),\n            totalSpent: totals.total,`,
    "customer create and update normalization"
  );

  index.text = insertBeforeOnce(
    index.text,
    "exports.lookupCustomerForSale = onCall(async (request) => {",
    'const { normalizeEgyptianPhone, buildPhoneSearchCandidates } = require("./utils/phone");\n\n',
    "lookup callable phone helper import"
  );

  const lookupStart = "exports.lookupCustomerForSale = onCall(async (request) => {";
  const lookupEnd = "\n});\n\nexports.createClientAuditLog";
  const startIndex = index.text.indexOf(lookupStart);
  const endIndex = index.text.indexOf(lookupEnd, startIndex);
  if (startIndex < 0 || endIndex < 0 || index.text.indexOf(lookupStart, startIndex + lookupStart.length) >= 0) {
    throw new Error("Could not safely identify the complete lookupCustomerForSale function; no files were changed.");
  }

  const newLookup = `exports.lookupCustomerForSale = onCall(async (request) => {
  const { caller } = await requireRoles(request, ["owner", "supervisor", "branch_manager", "assistant_manager", "sales"]);
  const branchId = request.data?.branchId;
  assertBranchAccess(caller, branchId);
  const rawPhone = validateText(request.data?.phone, "customer phone", 40, true);
  const normalizedPhone = normalizeEgyptianPhone(rawPhone);
  if (!normalizedPhone) return { customer: null };

  const db = admin.firestore();
  const branchSnap = await db.collection("branches").doc(branchId).get();
  if (!branchSnap.exists || branchSnap.data()?.archived === true || branchSnap.data()?.isArchived === true || ["disabled", "inactive", "archived"].includes(String(branchSnap.data()?.status || "").toLowerCase())) {
    throw new HttpsError("failed-precondition", "Branch is unavailable");
  }

  const phoneCandidates = buildPhoneSearchCandidates(rawPhone);
  const candidateQueries = [
    db.collection("customers").where("phoneNormalized", "==", normalizedPhone).limit(5),
    db.collection("customers").where("phone", "in", phoneCandidates).limit(10),
  ];
  const snapshots = await Promise.all(candidateQueries.map((candidateQuery) => candidateQuery.get()));
  const matches = new Map();
  for (const snapshot of snapshots) {
    for (const document of snapshot.docs) matches.set(document.id, document);
  }

  if (matches.size > 1) {
    throw new HttpsError(
      "failed-precondition",
      "Multiple customer records use this phone number. Resolve duplicate customer records before continuing."
    );
  }

  const customerDoc = matches.values().next().value;
  if (!customerDoc) return { customer: null };
  const customer = customerDoc.data() || {};
  return {
    customer: {
      name: typeof customer.name === "string" ? customer.name.slice(0, 150) : "",
      totalSpent: Number.isFinite(Number(customer.totalSpent)) ? Number(customer.totalSpent) : 0,
      ordersCount: Number.isFinite(Number(customer.ordersCount)) ? Number(customer.ordersCount) : 0,
    },
  };
});`;

  index.text = index.text.slice(0, startIndex) + newLookup + index.text.slice(endIndex + "\n});".length);

  writePrepared([hook, sales, index]);
  console.log("Customer phone lookup patch applied successfully.");
  console.log("Next: cd functions && npm test; then return to the project root and run npm run lint and npm run build.");
} catch (error) {
  console.error(`Customer phone lookup patch was NOT applied: ${error.message}`);
  process.exitCode = 1;
}
