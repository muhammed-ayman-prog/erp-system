import test from "node:test";
import assert from "node:assert/strict";
import {
  invoiceMatchesSearch,
  normalizeInvoiceSearchValue,
} from "./invoiceItemSearch.js";

const translate = (key) => ({
  "products.oilCategories.french": "فرنسي",
  "products.oilCategories.oriental": "شرقي",
  "products.pricing.orientalA": "شرقي A",
  "products.oilCategories.musk": "مسك",
  "products.types.product": "منتج",
  "products.types.oil": "زيت",
}[key] || key);

test("keeps existing invoice header search", () => {
  const invoice = {
    invoiceNumber: "CITY 2-0015",
    customerName: "Ahmed",
    items: [{ name: "Body Lotion", category: "Cream" }],
  };

  assert.equal(invoiceMatchesSearch(invoice, "city 2-0015"), true);
  assert.equal(invoiceMatchesSearch(invoice, "Ahmed"), true);
});

test("matches sold product name and product category", () => {
  const invoice = {
    items: [
      {
        name: "Amber Bottle",
        productName: "Amber Bottle",
        category: "French",
        subCategory: "Oriental-A",
        type: "product",
      },
    ],
  };

  assert.equal(invoiceMatchesSearch(invoice, "Amber Bottle"), true);
  assert.equal(invoiceMatchesSearch(invoice, "French"), true);
  assert.equal(invoiceMatchesSearch(invoice, "oriental a"), true);
  assert.equal(invoiceMatchesSearch(invoice, "product"), true);
});

test("matches raw oil sales by oil name and category", () => {
  const invoice = {
    items: [
      {
        id: "vanilla-powder",
        name: "فانيليا بودر",
        oilName: "فانيليا بودر",
        oilCategory: "French",
        category: "French",
        containerType: "oil",
      },
    ],
  };

  assert.equal(invoiceMatchesSearch(invoice, "فانيليا بودر"), true);
  assert.equal(invoiceMatchesSearch(invoice, "French"), true);
});

test("matches every oil in a blended item, including secondary components", () => {
  const invoice = {
    items: [
      {
        name: "Perfume 50ml",
        category: "French",
        oilComponents: [
          { oilId: "rose", oilName: "Rose", oilCategory: "French" },
          { oilId: "vanilla", oilName: "Vanilla", oilCategory: "Oriental-A" },
        ],
      },
    ],
  };

  assert.equal(invoiceMatchesSearch(invoice, "Rose"), true);
  assert.equal(invoiceMatchesSearch(invoice, "Vanilla"), true);
  assert.equal(invoiceMatchesSearch(invoice, "Oriental A"), true);
});

test("matches localized Arabic product categories and types", () => {
  const invoice = {
    items: [{ name: "Perfume", category: "French", type: "product" }],
  };

  assert.equal(invoiceMatchesSearch(invoice, "فرنسي", translate), true);
  assert.equal(invoiceMatchesSearch(invoice, "منتج", translate), true);
});

test("normalizes case, spaces, underscores, hyphens, and Arabic diacritics", () => {
  assert.equal(normalizeInvoiceSearchValue(" ORIENTAL-A "), "oriental a");
  assert.equal(normalizeInvoiceSearchValue("فَانِيليا"), "فانيليا");
  assert.equal(invoiceMatchesSearch({ items: [{ category: "Oriental-A" }] }, "ORIENTAL A"), true);
});

test("requires every query word but allows words across item fields", () => {
  const invoice = {
    items: [{ category: "French", oilName: "Vanilla" }],
  };

  assert.equal(invoiceMatchesSearch(invoice, "French Vanilla"), true);
  assert.equal(invoiceMatchesSearch(invoice, "French Musk"), false);
});

test("returns all invoices for an empty query and safely ignores missing item arrays", () => {
  assert.equal(invoiceMatchesSearch({ invoiceNumber: "A-1" }, ""), true);
  assert.equal(invoiceMatchesSearch({ invoiceNumber: "A-1" }, "not found"), false);
  assert.equal(invoiceMatchesSearch(null, ""), true);
});
