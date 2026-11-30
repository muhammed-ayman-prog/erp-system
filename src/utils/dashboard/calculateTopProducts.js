import { getRecordBusinessDate } from "../businessDay";

export default function calculateTopProducts(salesDocs, range) {
  const productMap = {};

  salesDocs.forEach((doc) => {
    const sale = doc.data();
    const day = getRecordBusinessDate(sale, ["saleDate", "createdAt"]);
    if (!day) return;

    if (range.from && day < range.from) return;
    if (range.to && day > range.to) return;
    if (!Array.isArray(sale.items)) return;

    sale.items.forEach((item) => {
      const name = item.name || "Unknown";
      const quantity = Number(item.qty ?? item.quantity ?? 0);
      if (!Number.isFinite(quantity) || quantity <= 0) return;
      productMap[name] = (productMap[name] || 0) + quantity;
    });
  });

  // Public sales documents are not a trusted source for profitability.
  // This general dashboard card ranks products by units sold instead.
  return Object.entries(productMap)
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
}
