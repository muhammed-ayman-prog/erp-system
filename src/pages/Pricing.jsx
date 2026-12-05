import { formatInteger } from "../utils/numberFormat";
import { localizeProductCategory } from "../utils/productLabels";
import { getActiveMuskPricingTypes, isArchivedProduct, shouldShowPricingRecord } from "../utils/pricingVisibility";
import AsyncActionButton from "../components/ui/AsyncActionButton";
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  updateDoc,
  doc,
} from "firebase/firestore";
import {
  BadgeCheck,
  ChevronDown,
  CircleDollarSign,
  Droplets,
  FlaskConical,
  Leaf,
  Package,
  Search,
  Settings2,
  Tag,
  Wallet,
} from "lucide-react";
import logAction from "../utils/logAction";
import { LOG_ACTIONS } from "../constants/logActions";
import { LOG_MODULES } from "../constants/logModules";
import { useAuth } from "../store/useAuth";
import { useTranslate } from "../useTranslate";
import { db } from "../firebaseDb";
import toast from "../utils/localizedToast";
import "./Pricing.css";

export default function Pricing() {
  const { user } = useAuth();
  const { t, tt, lang } = useTranslate();
  const [pricing, setPricing] = useState([]);
  const [readyProducts, setReadyProducts] = useState([]);
  const [pendingPricing, setPendingPricing] = useState({});
  const [pendingProducts, setPendingProducts] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [openSections, setOpenSections] = useState({
    french: true,
    french_bottles: true,
    french_samples: false,
    french_oil: false,
    french_boxes: false,
    oriental: false,
    oriental_bottles: false,
    oriental_samples: false,
    oriental_oil: false,
    oriental_boxes: false,
    musk: false,
    originals: false,
    creams: false,
    makhmaria: false,
    packaging: false,
    ready: true,
  });
  const [productsMap, setProductsMap] = useState(new Map());

  // Keep the existing Firestore reads and pricing records unchanged.
  useEffect(() => {
    let active = true;

    const fetchPricing = async () => {
      try {
        const [snapshot, readySnapshot] = await Promise.all([
          getDocs(collection(db, "pricing")),
          getDocs(collection(db, "products")),
        ]);

        if (!active) return;

        const allProducts = readySnapshot.docs.map((productDoc) => ({
          id: productDoc.id,
          ...productDoc.data(),
        }));

        const productsMapData = new Map(
          allProducts.map((product) => [product.id, product])
        );
        setProductsMap(productsMapData);

        const activeMuskTypes = getActiveMuskPricingTypes(allProducts);
        const data = snapshot.docs.map((pricingDoc) => ({
          id: pricingDoc.id,
          ...pricingDoc.data(),
        }));

        // Shared musk prices have no productId. Hide only tiers that no active
        // musk product uses, while preserving their saved price for restoration.
        const filteredPricing = data.filter((item) =>
          shouldShowPricingRecord(item, productsMapData, activeMuskTypes)
        );

        setPricing(
          filteredPricing.sort((a, b) => {
            const aName = `${a.category}_${a.grade || ""}_${a.container || ""}_${a.size || ""}`;
            const bName = `${b.category}_${b.grade || ""}_${b.container || ""}_${b.size || ""}`;
            return aName.localeCompare(bName);
          })
        );

        setReadyProducts(
          allProducts
            .filter(
              (product) =>
                !isArchivedProduct(product)
            )
            .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
        );
      } catch (error) {
        console.error("Failed to load pricing data", error);
        toast.error(tt("تعذر تحميل بيانات التسعير", "Could not load pricing data"));
      }
    };

    fetchPricing();
    return () => {
      active = false;
    };
  }, [tt]);

  // Existing pricing group definitions are preserved.
  const frenchPricing = useMemo(
    () => pricing.filter((item) => item.category === "french"),
    [pricing]
  );
  const frenchBottlePricing = useMemo(
    () => frenchPricing.filter((item) => item.container === "bottle"),
    [frenchPricing]
  );
  const frenchSamplePricing = useMemo(
    () => frenchPricing.filter((item) => item.container === "sample"),
    [frenchPricing]
  );

  const orientalPricing = useMemo(
    () => pricing.filter((item) => item.category === "oriental"),
    [pricing]
  );
  const orientalBottlePricing = useMemo(
    () => orientalPricing.filter((item) => item.container === "bottle"),
    [orientalPricing]
  );
  const orientalSamplePricing = useMemo(
    () => orientalPricing.filter((item) => item.container === "sample"),
    [orientalPricing]
  );

  const extrasPricing = useMemo(
    () =>
      pricing.filter((item) =>
        ["french_oil", "oriental_oil", "box_extra"].includes(item.category)
      ),
    [pricing]
  );
  const orientalOilPricing = useMemo(
    () => extrasPricing.filter((item) => item.category === "oriental_oil"),
    [extrasPricing]
  );
  const orientalBoxPricing = useMemo(
    () => extrasPricing.filter((item) => item.category === "box_extra"),
    [extrasPricing]
  );
  const muskPricing = useMemo(
    () => pricing.filter((item) => item.category?.startsWith("musk_")),
    [pricing]
  );
  const frenchOilPricing = useMemo(
    () => extrasPricing.filter((item) => item.category === "french_oil"),
    [extrasPricing]
  );

  const frenchBoxProducts = useMemo(
    () => readyProducts.filter((product) => product.subCategory === "box"),
    [readyProducts]
  );
  const originalProducts = useMemo(
    () =>
      readyProducts.filter(
        (product) =>
          product.type === "original" &&
          (product.price >= 0 || product.sellingPrice >= 0)
      ),
    [readyProducts]
  );
  const creamProducts = useMemo(
    () =>
      readyProducts.filter(
        (product) =>
          product.category?.toLowerCase() === "cream" &&
          (product.price >= 0 || product.sellingPrice >= 0)
      ),
    [readyProducts]
  );
  const makhmariaProducts = useMemo(
    () =>
      readyProducts.filter(
        (product) =>
          product.category?.toLowerCase() === "makhmaria" &&
          (product.price >= 0 || product.sellingPrice >= 0)
      ),
    [readyProducts]
  );
  const packagingProducts = useMemo(
    () =>
      readyProducts.filter(
        (product) =>
          product.type?.toLowerCase() === "packaging" &&
          (product.price >= 0 || product.sellingPrice >= 0)
      ),
    [readyProducts]
  );

  const customReadyGroups = useMemo(() => {
    const groups = new Map();
    readyProducts.forEach((product) => {
      if (
        product.type?.toLowerCase() !== "product" ||
        !product.customCategoryKey ||
        !product.customCategoryName ||
        !(product.price >= 0 || product.sellingPrice >= 0)
      ) {
        return;
      }

      const key = String(product.customCategoryKey);
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          name: String(product.customCategoryName),
          items: [],
        });
      }
      groups.get(key).items.push(product);
    });

    return [...groups.values()].sort((a, b) =>
      a.name.localeCompare(b.name, lang === "ar" ? "ar" : "en")
    );
  }, [readyProducts, lang]);

  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const hasPendingChanges =
    Object.keys(pendingPricing).length + Object.keys(pendingProducts).length;
  const readySellableCount =
    originalProducts.length +
    creamProducts.length +
    makhmariaProducts.length +
    packagingProducts.length +
    customReadyGroups.reduce((sum, group) => sum + group.items.length, 0);

  const filterPriceRows = (rows) => {
    if (!normalizedSearch) return rows;
    return rows.filter((item) => {
      const productName = item.productId
        ? productsMap.get(item.productId)?.name || ""
        : "";
      const rawValues = [
        productName,
        item.size,
        item.category,
        item.grade,
        item.container,
      ].filter(Boolean);
      const searchable = [
        ...rawValues,
        ...rawValues.map((value) => localizeProductCategory(value, t)),
      ]
        .join(" ")
        .toLocaleLowerCase();
      return searchable.includes(normalizedSearch);
    });
  };

  const filterReadyRows = (rows) => {
    if (!normalizedSearch) return rows;
    return rows.filter((item) =>
      [item.name, item.category, item.customCategoryName]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
        .includes(normalizedSearch)
    );
  };

  // Keep price-edit value normalization exactly as before.
  const handlePriceChange = (id, value) => {
    const numeric = Math.max(0, Number(value));
    setPendingPricing((previous) => ({ ...previous, [id]: numeric }));
  };

  const handleReadyPriceChange = (id, value) => {
    const numeric = Math.max(0, Number(value));
    setPendingProducts((previous) => ({ ...previous, [id]: numeric }));
  };

  const toggleSection = (key) => {
    setOpenSections((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  // Existing pricing write + audit behavior preserved.
  const savePricing = async (item) => {
    const newPrice = pendingPricing[item.id];
    if (newPrice === undefined) return;

    if (newPrice === item.price) {
      toast(tt("لا توجد تغييرات", "No changes"));
      return;
    }

    try {
      await updateDoc(doc(db, "pricing", item.id), { price: newPrice });

      await logAction({
        action: LOG_ACTIONS.PRICE_UPDATE,
        module: LOG_MODULES.PRICING,
        entityType: "pricing",
        performedBy: user?.uid,
        performedByName: user?.displayName || user?.email || "Unknown",
        targetId: item.id,
        targetName: [item.category, item.grade, item.size].filter(Boolean).join(" "),
        before: { price: item.price },
        after: { price: newPrice },
      });

      setPricing((previous) =>
        previous.map((pricingItem) =>
          pricingItem.id === item.id
            ? { ...pricingItem, price: newPrice }
            : pricingItem
        )
      );
      setPendingPricing((previous) => {
        const copy = { ...previous };
        delete copy[item.id];
        return copy;
      });
      toast.success(tt("تم تحديث السعر بنجاح", "Price updated successfully"));
    } catch (error) {
      console.error(error);
      toast.error(tt("فشل تحديث السعر", "Failed to update price"));
    }
  };

  // Existing ready-product price write + audit behavior preserved.
  const saveProductPrice = async (item) => {
    const newPrice = pendingProducts[item.id];
    if (newPrice === undefined) return;

    const currentPrice = item.sellingPrice ?? item.price ?? 0;
    if (newPrice === currentPrice) {
      toast(tt("لا توجد تغييرات", "No changes"));
      return;
    }

    try {
      await updateDoc(doc(db, "products", item.id), {
        sellingPrice: newPrice,
        price: newPrice,
      });

      await logAction({
        action: LOG_ACTIONS.PRICE_UPDATE,
        module: LOG_MODULES.PRICING,
        entityType: "product",
        performedBy: user?.uid,
        performedByName: user?.displayName || user?.email || "Unknown",
        targetId: item.id,
        targetName: item.name,
        before: { price: item.sellingPrice ?? item.price ?? 0 },
        after: { price: newPrice },
        details: { category: item.category, type: item.type },
      });

      setReadyProducts((previous) =>
        previous.map((product) =>
          product.id === item.id
            ? { ...product, sellingPrice: newPrice, price: newPrice }
            : product
        )
      );
      setPendingProducts((previous) => {
        const copy = { ...previous };
        delete copy[item.id];
        return copy;
      });
      toast.success(tt("تم تحديث السعر بنجاح", "Price updated successfully"));
    } catch (error) {
      console.error(error);
      toast.error(tt("فشل تحديث السعر", "Failed to update price"));
    }
  };

  const currencyLabel = tt("جنيه", "EGP");
  const priceRow = (item) => {
    const rawProductName = item.productId
      ? productsMap.get(item.productId)?.name || item.size || "—"
      : item.size || item.category || "—";
    const productName = item.productId
      ? rawProductName
      : localizeProductCategory(rawProductName, t);
    const pending = pendingPricing[item.id];
    const current = Number(item.price ?? 0);
    const changed = pending !== undefined && Number(pending) !== current;
    const label = [item.container, item.grade, item.category]
      .filter(Boolean)
      .map((value) => localizeProductCategory(value, t))
      .join(" · ");

    return (
      <div className="pricing-row" key={item.id}>
        <div className="pricing-row__identity">
          <strong>{productName}</strong>
          <span>{label || tt("تسعير عام", "General pricing")}</span>
        </div>
        <label className="pricing-price-field">
          <span>{tt("السعر", "Price")}</span>
          <div className="pricing-price-field__control">
            <input
              type="number"
              min="0"
              step="any"
              value={pending ?? current}
              onChange={(event) => handlePriceChange(item.id, event.target.value)}
              aria-label={`${tt("السعر", "Price")} ${productName}`}
            />
            <span>{currencyLabel}</span>
          </div>
        </label>
        <AsyncActionButton
          type="button"
          className="pricing-save-button"
          disabled={!changed}
          onClick={() => savePricing(item)}
        >
          <BadgeCheck size={16} />
          {tt("حفظ", "Save")}
        </AsyncActionButton>
      </div>
    );
  };

  const readyPriceRow = (item) => {
    const pending = pendingProducts[item.id];
    const current = Number(item.sellingPrice ?? item.price ?? 0);
    const changed = pending !== undefined && Number(pending) !== current;

    return (
      <div className="pricing-row pricing-row--ready" key={item.id}>
        <div className="pricing-row__identity">
          <strong>{item.name}</strong>
          <span>{item.customCategoryName || localizeProductCategory(item.category || item.type, t)}</span>
        </div>
        <label className="pricing-price-field">
          <span>{tt("سعر البيع", "Selling price")}</span>
          <div className="pricing-price-field__control">
            <input
              type="number"
              min="0"
              step="any"
              value={pending ?? current}
              onChange={(event) => handleReadyPriceChange(item.id, event.target.value)}
              aria-label={`${tt("سعر البيع", "Selling price")} ${item.name}`}
            />
            <span>{currencyLabel}</span>
          </div>
        </label>
        <AsyncActionButton
          type="button"
          className="pricing-save-button"
          disabled={!changed}
          onClick={() => saveProductPrice(item)}
        >
          <BadgeCheck size={16} />
          {tt("حفظ", "Save")}
        </AsyncActionButton>
      </div>
    );
  };

  const sectionHeader = (key, title, count, icon = <Settings2 size={18} />) => {
    const expanded = Boolean(openSections[key] || normalizedSearch);
    return (
      <button
        type="button"
        className="pricing-section__header"
        aria-expanded={expanded}
        onClick={() => toggleSection(key)}
      >
        <span className="pricing-section__heading">
          <span className="pricing-section__icon">{icon}</span>
          <span>{title}</span>
          <span className="pricing-count">{formatInteger(count, lang)}</span>
        </span>
        <ChevronDown className={expanded ? "is-expanded" : ""} size={19} />
      </button>
    );
  };

  const subsection = (key, title, rows, rowRenderer, icon) => {
    const filteredRows = rowRenderer === readyPriceRow
      ? filterReadyRows(rows)
      : filterPriceRows(rows);
    if (normalizedSearch && filteredRows.length === 0) return null;

    const expanded = Boolean(openSections[key] || normalizedSearch);
    return (
      <section className="pricing-subsection" key={key}>
        <button
          type="button"
          className="pricing-subsection__header"
          aria-expanded={expanded}
          onClick={() => toggleSection(key)}
        >
          <span>{icon}{title}</span>
          <span className="pricing-subsection__meta">
            <span>{formatInteger(filteredRows.length, lang)}</span>
            <ChevronDown className={expanded ? "is-expanded" : ""} size={16} />
          </span>
        </button>
        {expanded && (
          <div className="pricing-rows">
            {filteredRows.length
              ? filteredRows.map(rowRenderer)
              : <div className="pricing-empty-inline">{tt("لا توجد عناصر في هذا القسم", "No items in this section")}</div>}
          </div>
        )}
      </section>
    );
  };

  const mainSection = (key, title, count, children, icon) => {
    const filteredChildren = children.filter(Boolean);
    if (normalizedSearch && filteredChildren.length === 0) return null;
    const expanded = Boolean(openSections[key] || normalizedSearch);

    return (
      <section className="pricing-section" key={key}>
        {sectionHeader(key, title, count, icon)}
        {expanded && <div className="pricing-section__body">{filteredChildren}</div>}
      </section>
    );
  };

  const frenchChildren = [
    subsection("french_bottles", tt("الزجاجات الفرنسية", "French bottles"), frenchBottlePricing, priceRow, <Package size={15} />),
    subsection("french_samples", tt("العينات الفرنسية", "French samples"), frenchSamplePricing, priceRow, <Package size={15} />),
    subsection("french_boxes", tt("علب الفرنسي", "French boxes"), frenchBoxProducts, readyPriceRow, <Package size={15} />),
    subsection("french_oil", tt("الزيت الفرنسي الخام", "French pure oil"), frenchOilPricing, priceRow, <CircleDollarSign size={15} />),
  ];
  const orientalChildren = [
    subsection("oriental_bottles", tt("الزجاجات الشرقية", "Oriental bottles"), orientalBottlePricing, priceRow, <Package size={15} />),
    subsection("oriental_samples", tt("العينات الشرقية", "Oriental samples"), orientalSamplePricing, priceRow, <Package size={15} />),
    subsection("oriental_boxes", tt("إضافات العلب الشرقية", "Oriental box extras"), orientalBoxPricing, priceRow, <Package size={15} />),
    subsection("oriental_oil", tt("الزيت الشرقي الخام", "Oriental pure oil"), orientalOilPricing, priceRow, <CircleDollarSign size={15} />),
  ];

  const readyChildren = [
    subsection("originals", tt("العطور الأصلية", "Originals"), originalProducts, readyPriceRow, <Package size={15} />),
    subsection("creams", tt("الكريمات", "Creams"), creamProducts, readyPriceRow, <Package size={15} />),
    subsection("makhmaria", tt("المخمريات", "Makhmaria"), makhmariaProducts, readyPriceRow, <Package size={15} />),
    subsection("packaging", tt("التغليف", "Packaging"), packagingProducts, readyPriceRow, <Package size={15} />),
    ...customReadyGroups.map((group) =>
      subsection(
        `custom_${group.key}`,
        group.name,
        group.items,
        readyPriceRow,
        <Tag size={15} />
      )
    ),
  ];

  const displayedPricingCount = filterPriceRows(pricing).length;
  const displayedReadyCount = filterReadyRows(readyProducts).length;

  return (
    <div className="pricing-page" dir={lang === "ar" ? "rtl" : "ltr"}>
      <header className="pricing-hero">
        <div>
          <div className="pricing-eyebrow">{tt("إدارة الأسعار", "PRICE MANAGEMENT")}</div>
          <h1>{tt("التسعير", "Pricing")}</h1>
          <p>{tt("إدارة أسعار العبوات والزيوت والمنتجات الجاهزة من مكان واحد.", "Manage bottle, oil and ready-product prices from one workspace.")}</p>
        </div>
        <div className="pricing-hero__icon"><Wallet size={25} /></div>
      </header>

      <div className="pricing-stats">
        <article className="pricing-stat">
          <span className="pricing-stat__icon"><CircleDollarSign size={18} /></span>
          <div><span>{tt("سجلات التسعير", "Pricing records")}</span><strong>{formatInteger(pricing.length, lang)}</strong></div>
        </article>
        <article className="pricing-stat">
          <span className="pricing-stat__icon"><Package size={18} /></span>
          <div><span>{tt("المنتجات الجاهزة", "Ready products")}</span><strong>{formatInteger(readySellableCount, lang)}</strong></div>
        </article>
        <article className={`pricing-stat ${hasPendingChanges ? "pricing-stat--pending" : ""}`}>
          <span className="pricing-stat__icon"><Settings2 size={18} /></span>
          <div><span>{tt("تعديلات غير محفوظة", "Unsaved changes")}</span><strong>{formatInteger(hasPendingChanges, lang)}</strong></div>
        </article>
      </div>

      <div className="pricing-toolbar">
        <label className="pricing-search">
          <Search size={18} />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={tt("ابحث باسم المنتج أو الحجم أو التصنيف...", "Search product, size or category...")}
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery("")} aria-label={tt("مسح البحث", "Clear search")}>×</button>
          )}
        </label>
        <div className="pricing-toolbar__summary">
          {displayedPricingCount + displayedReadyCount} {tt("نتيجة", "results")}
        </div>
      </div>

      <div className="pricing-groups">
        {mainSection(
          "french",
          tt("الفرنسي", "French"),
          frenchBottlePricing.length + frenchSamplePricing.length + frenchBoxProducts.length + frenchOilPricing.length,
          frenchChildren,
          <FlaskConical size={19} />
        )}
        {mainSection(
          "oriental",
          tt("الشرقي", "Oriental"),
          orientalBottlePricing.length + orientalSamplePricing.length + orientalBoxPricing.length + orientalOilPricing.length,
          orientalChildren,
          <Leaf size={19} />
        )}
        {mainSection(
          "musk_group",
          tt("المسك", "Musk"),
          filterPriceRows(muskPricing).length,
          [subsection("musk", tt("أسعار المسك", "Musk prices"), muskPricing, priceRow, <CircleDollarSign size={15} />)],
          <Droplets size={19} />
        )}
        {mainSection(
          "ready",
          tt("المنتجات الجاهزة", "Ready products"),
          readySellableCount,
          readyChildren,
          <Package size={19} />
        )}
      </div>

      {normalizedSearch && displayedPricingCount === 0 && displayedReadyCount === 0 && (
        <div className="pricing-empty-state">
          <Search size={28} />
          <strong>{tt("لا توجد نتائج مطابقة", "No matching results")}</strong>
          <span>{tt("جرّب البحث باسم مختلف أو امسح عبارة البحث.", "Try another search term or clear your search.")}</span>
        </div>
      )}

      {!pricing.length && !readyProducts.length && (
        <div className="pricing-empty-state">
          <CircleDollarSign size={28} />
          <strong>{tt("لا توجد بيانات تسعير", "No pricing data")}</strong>
          <span>{tt("ستظهر الأسعار هنا بمجرد توفر المنتجات وسجلات التسعير.", "Prices will appear here when products and pricing records are available.")}</span>
        </div>
      )}
    </div>
  );
}
