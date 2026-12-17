import { formatInteger } from "../utils/numberFormat";
import { localizeProductCategory } from "../utils/productLabels";
import { Package, AlertTriangle, CircleX, Search } from "lucide-react";
import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { db } from "../firebaseDb";
import { useEffect, useState, useMemo, useLayoutEffect, useCallback } from "react";
import Topbar from "../components/Topbar";
import { useAuth } from "../store/useAuth";
import { useTranslate } from "../useTranslate";
import { useApp } from "../store/useApp"
import { theme } from "../theme";
import { getBranchScopedCollection, subscribeBranchScopedCollection } from "../constants/branches";
import { getBranchScope, getEffectiveBranchId } from "../utils/branchAccess";
import { getCustomProductCategories } from "../utils/productCategories";
import { getProductInventoryMovements, matchesInventoryProductCategory } from "../utils/inventoryProductMovements";
import { PURCHASE_CATEGORIES } from "../features/purchases/constants/purchaseCategories";
import AppCard from "../components/ui/AppCard";
import AppButton from "../components/ui/AppButton";
import InventoryProductDetailsModal from "../features/inventory/InventoryProductDetailsModal";
import { isArchivedProduct } from "../utils/pricingVisibility";
import { getBusinessMonthKey, getRecordBusinessDate } from "../utils/businessDay";
import {
  getUndonePurchaseReferenceIds,
  getCancelledSaleInvoicePairs,
  shouldIncludeInventoryStockMovement,
} from "../utils/inventoryMovementFilters";
import useIsMobile from "../hooks/useIsMobile";

const EMPTY_ROWS = [];
const EMPTY_MOVEMENTS = { incoming: [], outgoing: [] };
export default function Inventory() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const { t, tt, lang } = useTranslate();
const { selectedBranch } = useApp();
const effectiveBranch = getEffectiveBranchId(user, selectedBranch);
const branchToUse = user?.role === "owner"
  ? effectiveBranch || user?.branchIds?.[0] || ""
  : effectiveBranch;
const [operationsState, setOperationsState] = useState({ scope: "", transfers: [], adjustments: [] });
const transfers = operationsState.scope === branchToUse ? operationsState.transfers : EMPTY_ROWS;
const adjustments = operationsState.scope === branchToUse ? operationsState.adjustments : EMPTY_ROWS;


  const [productsList, setProductsList] = useState([]);
  const [inventoryRowsState, setInventoryRowsState] = useState({ scope: "", rows: [] });
  const products = useMemo(() => {
    // Keep the existing loading behavior: do not render zero quantities while
    // inventory for the newly selected branch is still being fetched.
    if (inventoryRowsState.scope !== branchToUse) return EMPTY_ROWS;

    const inventoryMap = {};
    inventoryRowsState.rows.forEach((item) => {
      if (!item.productId) return;
      inventoryMap[item.productId] = (inventoryMap[item.productId] || 0) + Number(item.quantity || 0);
    });
    return productsList.map((product) => ({
      ...product,
      quantity: inventoryMap[product.id] || 0,
    }));
  }, [productsList, inventoryRowsState, branchToUse]);
  const [stockState, setStockState] = useState({ scope: "", rows: [] });
  const stockData = stockState.scope === branchToUse ? stockState.rows : EMPTY_ROWS;
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(() => getBusinessMonthKey(new Date()));
  const closeProductDetails = useCallback(() => setSelectedProduct(null), []);
  const selectedProductMovements = useMemo(() => {
    if (!selectedProduct) return EMPTY_MOVEMENTS;
    return getProductInventoryMovements({
      productId: selectedProduct.id,
      stockRows: stockData,
      transfers,
      adjustments,
      branchId: branchToUse,
      monthKey: selectedMonth,
    });
  }, [selectedProduct, stockData, transfers, adjustments, branchToUse, selectedMonth]);
  useLayoutEffect(() => {
  let active = true;
  if (!user || !branchToUse || (user.role !== "owner" && branchToUse === "all")) {
    return () => { active = false; };
  }

  //  ALL → نسيبه زي ما هو (getDocs)
  if (
  branchToUse === "all" &&
  user?.role === "owner"
) {
    const fetchAll = async () => {
      try {
      const [inventorySnap, stockSnap] = await Promise.all([
        getDocs(collection(db, "inventory")),
        getDocs(collection(db, "stock"))
      ]);
      if (!active) return;

      setInventoryRowsState({
        scope: branchToUse,
        rows: inventorySnap.docs.map((document) => document.data()),
      });
      setStockState({ scope: branchToUse, rows: stockSnap.docs.map(d => d.data()) });
      } catch (error) {
        console.error("Inventory all-branch load failed", error);
        if (active) {
          setInventoryRowsState({ scope: branchToUse, rows: [] });
          setStockState({ scope: branchToUse, rows: [] });
        }
      }
    };

    fetchAll();
return () => { active = false; };
  }

  //  BRANCH → Real-time
  const unsubInventory = subscribeBranchScopedCollection({
    collectionRef: collection(db, "inventory"),
    user,
    selectedBranch: branchToUse,
    onData: (rows) => {
      if (!active) return;
      setInventoryRowsState({ scope: branchToUse, rows });
    },
    onError: (error) => {
      if (!active) return;
      console.error("Inventory listener failed", error);
      setInventoryRowsState({ scope: branchToUse, rows: [] });
    },
  });
  const unsubStock = subscribeBranchScopedCollection({
    collectionRef: collection(db, "stock"),
    user,
    selectedBranch: branchToUse,
    onData: (rows) => { if (active) setStockState({ scope: branchToUse, rows }); },
    onError: (error) => {
      if (!active) return;
      console.error("Stock listener failed", error);
      setStockState({ scope: branchToUse, rows: [] });
    },
  });
  return () => {
    active = false;
    unsubInventory();
    unsubStock();
  };

}, [branchToUse, user]);
useLayoutEffect(() => {
  let active = true;
  const scope = getBranchScope(user, branchToUse);
  if (scope.type === "none") return () => { active = false; };

  const chunks = [];
  if (scope.type === "ownerAll") chunks.push(null);
  else {
    for (let index = 0; index < scope.branchIds.length; index += 30) {
      chunks.push(scope.branchIds.slice(index, index + 30));
    }
  }
  if (!chunks.length) return () => { active = false; };

  const transferQueries = chunks.flatMap((ids) => {
    if (ids === null) return [collection(db, "transfers")];
    const operator = ids.length === 1 ? "==" : "in";
    const value = ids.length === 1 ? ids[0] : ids;
    return [
      query(collection(db, "transfers"), where("fromBranch", operator, value)),
      query(collection(db, "transfers"), where("toBranch", operator, value)),
    ];
  });

  Promise.all([
    Promise.all(transferQueries.map((transferQuery) => getDocs(transferQuery))),
    getBranchScopedCollection({ collectionRef: collection(db, "adjustments"), user, selectedBranch: branchToUse }),
  ]).then(([transferSnapshots, adjustmentRows]) => {
    if (!active) return;
    const uniqueTransfers = new Map();
    transferSnapshots.forEach((snapshot) => snapshot.docs.forEach((transferDoc) => {
      uniqueTransfers.set(transferDoc.id, { id: transferDoc.id, ...transferDoc.data() });
    }));
    setOperationsState({ scope: branchToUse, transfers: [...uniqueTransfers.values()], adjustments: adjustmentRows });
  }).catch((error) => {
    console.error("Inventory transfer/adjustment load failed", error);
    if (active) setOperationsState({ scope: branchToUse, transfers: [], adjustments: [] });
  });

  return () => { active = false; };
}, [branchToUse, user]);
useEffect(() => {
  let active = true;
  getDocs(collection(db, "products"))
    .then((snap) => {
      if (!active) return;
      const data = snap.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      }));
      setProductsList(data);
    })
    .catch((error) => {
      console.error("Inventory products load failed", error);
      if (active) setProductsList([]);
    });
  return () => { active = false; };
}, []);



  const filtered = useMemo(() => {
  return products.filter((product) =>
    !isArchivedProduct(product) &&
    (product.name || "").toLowerCase().includes(search.toLowerCase()) &&
    matchesInventoryProductCategory(product, selectedCategory)
  );
}, [products, search, selectedCategory]);

// Custom ready-product categories are stored on product documents, so the
// Inventory page can render them dynamically without a separate collection.
const customInventoryCategories = useMemo(
  () => getCustomProductCategories(products, lang === "ar" ? "ar" : "en"),
  [products, lang]
);
const inventoryCategories = useMemo(() => [
  ...PURCHASE_CATEGORIES,
  ...customInventoryCategories.map((category) => ({
    id: `custom:${category.key}`,
    label: category.name,
    isCustom: true,
  })),
], [customInventoryCategories]);

const emptyStats = {
  opening: 0,
  inQty: 0,
  outQty: 0,
  closing: 0
};
const renderSection = (title, type, isSub = false, customCategoryKey = null, categoryFilter = null) => {
  const items = filtered
  .filter(p => {
    const sub = (p.subCategory || "").toLowerCase().trim();
    const cat = (p.category || "").toLowerCase().trim();

    if (categoryFilter) return categoryFilter(p);

    if (customCategoryKey) {
      return String(p.type || "").toLowerCase() === "product" &&
        String(p.customCategoryKey || "") === String(customCategoryKey);
    }

    return isSub
      ? sub === type.toLowerCase()
      : cat === type.toLowerCase();
  })
  .sort((a, b) => {

    const getPriority = (p) => {
      const category = (p.category || "").toLowerCase();
      const sub = (p.subCategory || "").toLowerCase();

      const isComposed =
        category.includes("french") ||
        category.includes("oriental") ||
        category.includes("musk");

      const isReadyOrContainer =
        ["cream", "makhmaria", "original"].includes(category) ||
        Boolean(p.customCategoryKey) ||
        ["bottle", "box", "samples"].includes(sub);

      const isLowStock =
        p.quantity > 0 &&
        (
          (isComposed && p.quantity <= 100) ||
          (isReadyOrContainer && p.quantity <= 5)
        );

      //  Out of stock آخر حاجة
      if (p.quantity === 0) return 3;

      //  Low stock قبل الـ out
      if (isLowStock) return 2;

      //  الباقي الطبيعي
      return 1;
    };

    const priorityA = getPriority(a);
    const priorityB = getPriority(b);

    // الأولوية
    if (priorityA !== priorityB) {
      return priorityA - priorityB;
    }

    // داخل نفس المجموعة → أعلى stock الأول
    return b.quantity - a.quantity;
  });

  if (items.length === 0) return null;

  return (
  <div
    key={customCategoryKey ? `custom-${customCategoryKey}` : type}
    style={{ marginBottom: "30px" }}
  >
      <div style={{ display: "inline-block" }}>
  <h2 style={{
    marginBottom: "6px",
    marginTop: "25px",
    fontSize: "20px",
    fontWeight: "600",
    letterSpacing: "-0.3px",
    color: theme.colors.text
  }}>
    {title}
  </h2>

  <div style={{
    height: "3px",
    background: theme.colors.primary,
    borderRadius: "10px",
    width: "100%"
  }} />
</div>
      <div style={{
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
  gap: "15px"
}}>
      {items.map((p) => {
  const stats = statsMap[p.id] || emptyStats;
        const category = (p.category || "").toLowerCase();
const sub = (p.subCategory || "").toLowerCase();

//  French / Oriental / Musk
const isComposed =
  category.includes("french") ||
  category.includes("oriental") ||
  category.includes("musk");

//  Ready + Containers
const isReadyOrContainer =
  ["cream", "makhmaria", "original"].includes(category) ||
  ["bottle", "box", "samples"].includes(sub);

//  condition النهائي
const isLowStock =
  p.quantity > 0 &&
  (
    (isComposed && p.quantity <= 100) ||
    (isReadyOrContainer && p.quantity <= 5)
  );

        return (
          <div
  key={p.id}
  role="button"
  tabIndex={0}
  aria-label={`${tt("عرض تفاصيل حركات", "View movement details for")} ${p.name}`}
  onClick={() => setSelectedProduct(p)}
  onKeyDown={(event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelectedProduct(p);
    }
  }}
  style={{
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "8px",
    background:
  p.quantity === 0
    ? "color-mix(in srgb, var(--aps-danger) 5%, transparent)"
    : isLowStock
    ? "color-mix(in srgb, var(--aps-brand-500) 5%, transparent)"
    : theme.colors.card,

border:
  p.quantity === 0
    ? `1px solid ${theme.colors.danger}`
    : isLowStock
    ? `1px solid ${theme.colors.warning}`
    : `1px solid ${theme.colors.border}`,
    padding: isMobile ? "12px" : "16px",
    borderRadius: "20px",
    margin: "10px 0",
    boxShadow: "0 6px 16px color-mix(in srgb, var(--aps-text) 5%, transparent)",
    transition: "0.2s",
    cursor: "pointer"
  }}

  onMouseEnter={(e) => {
  if (window.innerWidth > 768) {
    e.currentTarget.style.transform = "translateY(-6px)";
    e.currentTarget.style.boxShadow = "0 12px 30px color-mix(in srgb, var(--aps-text) 12%, transparent)";
  }
}}

onMouseLeave={(e) => {
  if (window.innerWidth > 768) {
    e.currentTarget.style.transform = "translateY(0)";
  }
}}
>
            <div>
              <strong style={{
  fontSize: isMobile ? "14px" : "16px",
  fontWeight: "600",
  color: theme.colors.text
}}>
  {p.name}
</strong>


              <div style={{ fontSize: "12px", opacity: 0.7 }}>
                {(p.customCategoryName || localizeProductCategory(p.category, t))} {p.size && `- ${p.size}`}
              </div>
            </div>

            <div style={{ marginTop: "10px" }}>
              <span style={{
  fontWeight: "600",
  fontSize: "13px",
  padding: "6px 14px",
  borderRadius: "999px",
  background:
  p.quantity === 0
    ? "color-mix(in srgb, var(--aps-danger) 10%, transparent)"
    : isLowStock
    ? "color-mix(in srgb, var(--aps-brand-500) 10%, transparent)"
    : "color-mix(in srgb, var(--aps-success) 10%, transparent)",

color:
  p.quantity === 0
    ? theme.colors.danger
    : isLowStock
    ? theme.colors.warning
    : theme.colors.success

}}>
  {formatInteger(p.quantity, lang)}
</span>
{p.quantity === 0 && (
  <div style={{ color: theme.colors.danger, fontSize: "12px" }}>
     {tt("نفد المخزون", "Out of stock")}
  </div>
)}

{isLowStock && (
  <div style={{ color: theme.colors.warning, fontSize: "12px" }}>
     {tt("مخزون منخفض", "Low stock")}
  </div>
)}
<div style={{
  marginTop: "8px",
  fontSize: "12px",
  opacity: 0.7
}}>
  <div>{tt("رصيد بداية المدة:", "Opening:")} {formatInteger(stats.opening, lang)}</div>
  <div>{tt("الوارد:", "In:")} {formatInteger(stats.inQty, lang)}</div>
  <div>{tt("المنصرف:", "Out:")} {formatInteger(stats.outQty, lang)}</div>
  <div>{tt("رصيد نهاية المدة:", "Closing:")} {formatInteger(stats.closing, lang)}</div>
</div>


            </div>
          </div>
        );
      })}
</div>
    </div>
  );
};
const statsMap = (() => {

  const map = {};

  const monthKey = selectedMonth;

  // A purchase reversal shares the original purchase referenceId. Exclude both
  // the original purchase movements and their undo movements from the normal
  // movement totals while preserving every row in the stock ledger.
  const undonePurchaseReferenceIds = getUndonePurchaseReferenceIds(stockData);
  const cancelledSaleInvoicePairs = getCancelledSaleInvoicePairs(stockData);

stockData.forEach((s) => {
  if (!s.productId) return;
  if (!shouldIncludeInventoryStockMovement(
    s,
    undonePurchaseReferenceIds,
    cancelledSaleInvoicePairs
  )) return;

  // تجاهل إعادة بيع المنتجات المرتجعة:
  // لأنها لا تخصم من المخزون العادي
  const recordType = String(s.type || "").toLowerCase();

  const movementType = String(
    s.movementType || s.movementSource || ""
  ).toUpperCase();

  if (
    recordType === "resell" ||
    movementType === "RETURN_RESALE"
  ) {
    return;
  }

  const movementDate = getRecordBusinessDate(s, ["createdAt"]);
  if (!movementDate) return;
  const movementMonth = movementDate.slice(0, 7);

  const quantity = Number(s.quantity) || 0;

  if (quantity <= 0) return;

  if (!map[s.productId]) {
    map[s.productId] = {
      opening: 0,
      inQty: 0,
      outQty: 0,
      closing: 0
    };
  }

  const stat = map[s.productId];

  // تحديد اتجاه الحركة
  const explicitDirection = String(
    s.direction || ""
  ).toUpperCase();

  const direction =
    explicitDirection === "IN" ||
    explicitDirection === "OUT"
      ? explicitDirection
      : ["sale", "waste"].includes(recordType)
      ? "OUT"
      : "IN";

  // قبل الشهر: حساب Opening
  if (movementMonth < monthKey) {
    if (direction === "OUT") {
      stat.opening -= quantity;
    } else {
      stat.opening += quantity;
    }
  }

  // Within the selected Cairo business month.
  if (movementMonth === monthKey) {
    if (direction === "OUT") {
      stat.outQty += quantity;
    } else {
      stat.inQty += quantity;
    }
  }

  stat.closing =
    stat.opening +
    stat.inQty -
    stat.outQty;
});

    //  TRANSFERS
  transfers.forEach(t => {
    // Reversed transfers remain in the audit trail but are not active movement.
    if (t.reversed === true || t.isReversed === true || t.status === "reversed") return;
    if (!t.productId) return;

    if (!map[t.productId]) {
      map[t.productId] = { opening: 0, inQty: 0, outQty: 0, closing: 0 };
    }

    const stat = map[t.productId];

    const transferDate = getRecordBusinessDate(t, ["transferDate", "createdAt"]);
    if (!transferDate) return;
    const transferMonth = transferDate.slice(0, 7);

    const currentBranch = branchToUse;

    if (!currentBranch) return;

    // قبل الشهر
    if (transferMonth < monthKey) {
      if (t.toBranch === currentBranch) stat.opening += t.qty;
      if (t.fromBranch === currentBranch) stat.opening -= t.qty;
    }

    if (transferMonth === monthKey) {
      if (t.toBranch === currentBranch) stat.inQty += t.qty;
      if (t.fromBranch === currentBranch) stat.outQty += t.qty;
    }

    stat.closing = stat.opening + stat.inQty - stat.outQty;
  });

  //  ADJUSTMENTS
  adjustments.forEach(a => {
    // Reversed adjustments remain in the audit trail but are not active movement.
    if (a.reversed === true || a.isReversed === true || a.status === "reversed") return;
    if (!a.productId) return;

    if (!map[a.productId]) {
      map[a.productId] = { opening: 0, inQty: 0, outQty: 0, closing: 0 };
    }

    const stat = map[a.productId];

    const adjustmentDate = getRecordBusinessDate(a, ["createdAt"]);
    if (!adjustmentDate) return;
    const adjustmentMonth = adjustmentDate.slice(0, 7);
    const type = a.adjustType || a.type;

    if (adjustmentMonth < monthKey) {
      if (type === "increase") stat.opening += a.qty;
      else stat.opening -= a.qty;
    }

    if (adjustmentMonth === monthKey) {
      if (type === "increase") stat.inQty += a.qty;
      else stat.outQty += a.qty;
    }

    stat.closing = stat.opening + stat.inQty - stat.outQty;
  });
  return map;

})();



useEffect(() => {
  const style = document.createElement("style");
  style.innerHTML = `
    @keyframes fadeIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
  `;
  document.head.appendChild(style);

  return () => {
    document.head.removeChild(style);
  };
}, []);
return (
  <div style={{ padding: isMobile ? "10px" : "20px" }}>



    <h1>{t("sidebar.inventory")}</h1>

    <input
  type="month"
  value={selectedMonth}
  onChange={(e) => setSelectedMonth(e.target.value)}
  style={{
    marginBottom: "20px",
    padding: "10px",
    borderRadius: "10px",
    border: `1px solid ${theme.colors.border}`,
    background: theme.colors.card,
    color: theme.colors.text,
    width: "100%"
  }}
/>

{user?.role === "owner" && !selectedBranch && (
  <p style={{ marginBottom: "20px", opacity: 0.6,color: theme.colors.muted }}>
    {tt("اختار فرع من فوق", "Select a branch above")}
  </p>
)}

{/*  Stats */}
<div style={{
  display: "flex",
  flexWrap: "wrap", //  مهم
  gap: "10px",
  marginBottom: "25px"
}}>
  {[
    { label: tt("المنتجات", "Products"), value: products.length, icon: <Package size={18} />, color: theme.colors.primary },
    {
  label: tt("مخزون منخفض", "Low Stock"),
  value: products.filter(p => {
    const category = (p.category || "").toLowerCase();
    const sub = (p.subCategory || "").toLowerCase();

    const isComposed =
      category.includes("french") ||
      category.includes("oriental");

    const isReadyOrContainer =
      ["cream", "makhmaria", "original"].includes(category) ||
      Boolean(p.customCategoryKey) ||
      ["bottle", "box", "samples"].includes(sub);

    return (
      p.quantity > 0 &&
      (
        (isComposed && p.quantity <= 100) ||
        (isReadyOrContainer && p.quantity <= 5)
      )
    );
  }).length,
  icon: <AlertTriangle size={18} />,
  color: theme.colors.warning
},
    { label: tt("نفد المخزون", "Out of stock"), value: products.filter(p => p.quantity === 0).length, icon: <CircleX size={18} />, color: theme.colors.danger }
  ].map((card, i) => (
    <div
      key={i}
      style={{
        flex: "1 1 120px",
        background: theme.colors.card,
        border: `1px solid ${theme.colors.border}`,
        backdropFilter: "blur(10px)",
        padding: "18px",
        borderRadius: "16px",
        boxShadow: "0 8px 20px color-mix(in srgb, var(--aps-text) 5%, transparent)",
        transition: "0.2s"
      }}
      onMouseEnter={(e) => {
        if (window.innerWidth > 768)
        e.currentTarget.style.transform = "translateY(-4px)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "13px", color: theme.colors.textSecondary }}>
        <span style={{ display: "inline-flex", color: card.color || theme.colors.primary }}>{card.icon}</span>
        {card.label}
      </div>
      <div style={{
        fontSize: "22px",
        fontWeight: "600",
        marginTop: "5px"
      }}>
        {formatInteger(card.value || 0, lang)}
      </div>
    </div>
  ))}
</div>
{/*  Search */}
<div style={{ position: "relative", marginBottom: "20px" }}>
  <span
    aria-hidden="true"
    style={{
      position: "absolute",
      left: "12px",
      top: "50%",
      transform: "translateY(-50%)",
      color: "var(--aps-text-muted)",
      display: "inline-flex",
      pointerEvents: "none",
    }}
  >
    <Search size={17} strokeWidth={1.9} />
  </span>

  <input
    placeholder={tt("ابحث عن منتج...", "Search product...")}
    value={search}
    onChange={(e) => setSearch(e.target.value)}
    style={{
      padding: "14px 18px 14px 35px",
      width: "100%",
      maxWidth: "100%", //  ضيف دي
      borderRadius: "16px",
      border: `1px solid ${theme.colors.border}`,
      background: theme.colors.card,
      color: theme.colors.text,
      outline: "none",
      fontSize: "14px",
      boxShadow: "0 6px 16px color-mix(in srgb, var(--aps-text) 4%, transparent)"
    }}
  />
</div>

<AppCard>
  <div style={{ display: "flex", gap: theme.spacing.sm, flexWrap: "wrap" }}>
    {inventoryCategories.map((category) => (
      <AppButton
        key={category.id}
        variant={selectedCategory === category.id ? "primary" : "secondary"}
        onClick={() => setSelectedCategory(category.id)}
      >
        {category.isCustom ? category.label : t(category.label)}
      </AppButton>
    ))}
  </div>
</AppCard>

      {filtered.length === 0 && selectedBranch && (
  <p style={{
    opacity: 0.6,
    color: theme.colors.muted,
    textAlign: "center"
  }}>
    {tt("مفيش نتائج", "No results found")}
  </p>
)}



      {!selectedBranch && user?.role === "owner" ? null : (
  <>

    {renderSection("French", "French")}
    {renderSection("Oriental A", "Oriental-A")}
    {renderSection("Oriental B", "Oriental-B")}
    {renderSection("Oriental C", "Oriental-C")}

    {renderSection("Musk", "Musk")}
    {renderSection("Cream", "Cream")}
    {renderSection("Makhmaria", "Makhmaria")}

    {renderSection("Bottles", "Bottle", true)}
    {renderSection("Samples", "samples", true)}
    {renderSection("Boxes", "Box", true)}
    {selectedCategory === "containers" && renderSection(
      tt("عبوات أخرى", "Other containers"),
      "other-containers",
      false,
      null,
      (product) => {
        const subCategory = String(product.subCategory || "").trim().toLowerCase();
        return matchesInventoryProductCategory(product, "containers") &&
          !["bottle", "box", "samples"].includes(subCategory);
      }
    )}
    {renderSection("Original", "Original")}
    {customInventoryCategories.map((category) =>
      renderSection(category.name, `custom:${category.key}`, false, category.key)
    )}
  </>
)}

      <InventoryProductDetailsModal
        open={Boolean(selectedProduct)}
        onClose={closeProductDetails}
        product={selectedProduct}
        movements={selectedProductMovements}
        monthKey={selectedMonth}
      />
    </div>
  );
}
