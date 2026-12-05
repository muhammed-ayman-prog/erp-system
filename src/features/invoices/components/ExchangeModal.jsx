import { formatInteger } from "../../../utils/numberFormat";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { httpsCallable } from "firebase/functions";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Package,
  Plus,
  Repeat2,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";

import AppButton from "../../../components/ui/AppButton";
import AppInput from "../../../components/ui/AppInput";
import AppToast from "../../../components/AppToast";
import ProductPopup from "../../sales/components/ProductPopup";
import { SalesProvider } from "../../sales/context/SalesContext";
import { usePopupState } from "../../sales/hooks/usePopupState";
import { useProducts } from "../../sales/hooks/useProducts";
import { useReturnedItems } from "../../returns/hooks/useReturnedItems";
import { db } from "../../../firebaseDb";
import { functions } from "../../../firebaseFunctions";
import { theme as appTheme } from "../../../theme";
import { localizeProductCategory } from "../../../utils/productLabels";
import toast from "../../../utils/localizedToast";
import { useAuth } from "../../../store/useAuth";
import {
  calculateExchangeReturnPreview,
  calculateReplacementTotals,
  getInvoiceAvailableReturnLines,
} from "../utils/exchangePreview";

import "../../sales/style/popup.css";

const roundMoney = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
const number = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const normalize = (value) => String(value || "").trim().toLowerCase();
const isOil = (item) => normalize(item?.containerType || item?.container) === "oil";
const isMuskProduct = (product) =>
  normalize(product?.category).includes("musk") ||
  normalize(product?.subCategory) === "musk" ||
  Boolean(product?.muskType);
const isOilProduct = (product) => {
  const category = normalize(product?.category);
  return category.includes("french") || category.includes("oriental") || isMuskProduct(product);
};
const isReadyProduct = (product) => {
  const type = normalize(product?.type);
  const category = normalize(product?.category);
  const subCategory = normalize(product?.subCategory);
  const isBuiltInReadyBody = ["cream", "makhmaria"].some((value) =>
    category.includes(value) || subCategory.includes(value)
  );
  const isCustomReady = Boolean(product?.customCategoryKey && product?.customCategoryName);
  const hasFixedPrice = number(product?.sellingPrice ?? product?.price) > 0;
  return ["product", "original"].includes(type) ||
    isBuiltInReadyBody ||
    isCustomReady ||
    (!type && !isOilProduct(product) && hasFixedPrice);
};
const isReadyContainer = (type) =>
  ["original", "ready", "cream", "مخمرية"].includes(normalize(type));

function getProductPrice(product, size, containerType, pricing) {
  if (containerType === "oil") {
    const category = normalize(product?.category);
    const qty = number(product?.oilQty);
    if (category.includes("french")) {
      const row = pricing.find((entry) => entry.category === "french_oil");
      return qty * number(row?.price);
    }
    if (category.includes("oriental")) {
      const grade = category.includes("-a") ? "A" : category.includes("-b") ? "B" : category.includes("-c") ? "C" : null;
      const row = pricing.find((entry) => entry.category === "oriental_oil" && String(entry.grade).toUpperCase() === grade);
      return grade ? qty * number(row?.price) : 0;
    }
    if (category.includes("musk")) {
      const row = pricing.find((entry) => entry.category === "oriental_oil" && String(entry.grade).toUpperCase() === "B");
      return qty * number(row?.price);
    }
    return 0;
  }

  const category = normalize(product?.category);
  const type = normalize(containerType);
  const sizeValue = typeof size === "object" ? (size?.size || size?.name) : size;
  const normalizeSize = (value) => normalize(value).replace(/\s/g, "");
  const musk = isMuskProduct(product);
  const orientalGrade = category.includes("-a") ? "A" : category.includes("-b") ? "B" : category.includes("-c") ? "C" : null;

  if (musk) {
    if (type === "box") {
      const base = number(size?.sellingPrice ?? size?.price);
      const extra = pricing.find((entry) => entry.category === "box_extra" && String(entry.grade).toUpperCase() === "B");
      return base > 0 ? base + number(extra?.price) : 0;
    }
    const row = pricing.find((entry) =>
      entry.category === "oriental" && String(entry.grade).toUpperCase() === "B" &&
      normalize(entry.container) === type && normalizeSize(entry.size) === normalizeSize(sizeValue)
    );
    return number(row?.price);
  }

  if (category.includes("oriental")) {
    if (!orientalGrade) return 0;
    if (type !== "box") {
      const row = pricing.find((entry) =>
        entry.category === "oriental" && String(entry.grade).toUpperCase() === orientalGrade &&
        normalize(entry.container) === type && normalizeSize(entry.size) === normalizeSize(sizeValue)
      );
      return number(row?.price);
    }
    const base = number(size?.sellingPrice ?? size?.price);
    const extra = pricing.find((entry) => entry.category === "box_extra" && String(entry.grade).toUpperCase() === orientalGrade);
    return base > 0 ? base + number(extra?.price) : 0;
  }

  if (category.includes("french")) {
    if (type === "box") {
      const base = number(size?.sellingPrice ?? size?.price);
      return base > 0 ? base : 0;
    }
    const row = pricing.find((entry) =>
      entry.category === "french" && normalize(entry.container) === type && normalizeSize(entry.size) === normalizeSize(sizeValue)
    );
    return number(row?.price);
  }
  return 0;
}

function createRequestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `exchange-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function getRequiredInventory(cart) {
  const required = new Map();
  const add = (id, quantity, name) => {
    if (!id || quantity <= 0) return;
    const key = String(id);
    const current = required.get(key) || { quantity: 0, name: name || key };
    current.quantity += quantity;
    required.set(key, current);
  };

  for (const item of cart) {
    if (item.isReturned) continue;
    const type = normalize(item.containerType);
    const qty = Math.max(1, number(item.qty, 1));
    if (type === "oil") {
      add(item.oilId || item.id, number(item.selectedMl ?? item.oilQty), item.oilName || item.name);
      continue;
    }
    if (isReadyContainer(type)) {
      add(item.id, qty, item.name);
      continue;
    }
    add(item.containerId || item.id, qty, item.containerName || item.name);
    (Array.isArray(item.oilComponents) ? item.oilComponents : []).forEach((component) => {
      add(component.oilId || component.id, number(component.quantityML ?? component.oilQty) * qty, component.oilName || item.name);
    });
  }
  return required;
}

function currency(lang) {
  return lang === "ar" ? "ج.م" : "EGP";
}

function money(value, lang) {
  return formatInteger(number(value), lang);
}

function ExchangeModal({
  open,
  selectedInvoice,
  liveReturns = [],
  exchangeHistory = [],
  lang,
  t,
  isMobile,
  onClose,
  setInvoices,
  setSelectedInvoice,
  setPreviousReturns,
}) {
  const { user } = useAuth();
  const branchId = selectedInvoice?.branchId;
  const { productsWithStock = [], inventoryMap = {}, loadingProducts, pricing = [] } = useProducts(branchId);
  const { returnedItems = [] } = useReturnedItems(branchId);
  const popupState = usePopupState();
  const { setShowPopup } = popupState;
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [productSearch, setProductSearch] = useState("");
  const [returnSearch, setReturnSearch] = useState("");
  const [returnedStockSearch, setReturnedStockSearch] = useState("");
  const [secondOilSearch, setSecondOilSearch] = useState("");
  const [showSecondOilPicker, setShowSecondOilPicker] = useState(false);
  const [selectedReturnQuantities, setSelectedReturnQuantities] = useState({});
  const [replacementCart, setReplacementCart] = useState([]);
  const [invoiceDiscountInput, setInvoiceDiscountInput] = useState("");
  const [settlementMethod, setSettlementMethod] = useState("cash");
  const [submitting, setSubmitting] = useState(false);
  const [inlineToastText, setInlineToastText] = useState("");
  const [showInlineToast, setShowInlineToast] = useState(false);
  const requestIdentityRef = useRef({ fingerprint: "", id: "" });

  const isOwner = normalize(user?.role) === "owner";
  const popupToastTimer = useRef(null);

  useEffect(() => () => {
    if (popupToastTimer.current) clearTimeout(popupToastTimer.current);
  }, []);

  useEffect(() => {
    if (!showInlineToast) return undefined;
    popupToastTimer.current = setTimeout(() => setShowInlineToast(false), 2600);
    return () => {
      if (popupToastTimer.current) clearTimeout(popupToastTimer.current);
    };
  }, [showInlineToast]);

  useEffect(() => {
    setSelectedReturnQuantities({});
    setReplacementCart([]);
    setInvoiceDiscountInput("");
    setSettlementMethod("cash");
    setProductSearch("");
    setReturnSearch("");
    setReturnedStockSearch("");
    requestIdentityRef.current = { fingerprint: "", id: "" };
    setShowPopup(false);
  }, [selectedInvoice?.id, setShowPopup]); // Reset the workspace when the source invoice changes.

  const returnLines = useMemo(
    () => getInvoiceAvailableReturnLines(selectedInvoice, liveReturns, (item) => {
      const productId = item?.productId || item?.id || "";
      const type = normalize(item?.containerType || item?.container);
      const size = item?.size || "";
      const components = Array.isArray(item?.oilComponents)
        ? item.oilComponents
        : [];
      const composition = components.map((component) => `${component.oilId || component.id}:${number(component.quantityML ?? component.oilQty)}`).sort().join("|");
      return `${productId}_${type}_${size}_${composition}`;
    }),
    [selectedInvoice, liveReturns]
  );

  const selectedReturnLines = useMemo(() => returnLines.filter((line) =>
    number(selectedReturnQuantities[line.itemIndex]) > 0
  ), [returnLines, selectedReturnQuantities]);

  const returnInventoryCredits = useMemo(() => {
    const credits = new Map();
    const addCredit = (id, quantity) => {
      if (!id || quantity <= 0) return;
      const key = String(id);
      credits.set(key, (credits.get(key) || 0) + quantity);
    };
    selectedReturnLines.forEach((line) => {
      const item = line.item;
      const quantity = number(selectedReturnQuantities[line.itemIndex]);
      if (line.isOil) addCredit(item.oilId || item.id, quantity);
      else if (isReadyContainer(item.containerType)) addCredit(item.productId || item.id, quantity);
    });
    return credits;
  }, [selectedReturnLines, selectedReturnQuantities]);

  const returnPreview = useMemo(() =>
    calculateExchangeReturnPreview(selectedInvoice, selectedReturnQuantities),
  [selectedInvoice, selectedReturnQuantities]);

  const replacementTotals = useMemo(() =>
    calculateReplacementTotals(replacementCart, invoiceDiscountInput, isOwner),
  [replacementCart, invoiceDiscountInput, isOwner]);

  const settlementDifference = roundMoney(replacementTotals.total - returnPreview.returnAmount);
  const settlementDirection = settlementDifference > 0.009
    ? "in"
    : settlementDifference < -0.009
      ? "out"
      : "none";

  useEffect(() => {
    setSettlementMethod("cash");
  }, [settlementDirection]);

  const selectableProducts = useMemo(() => {
    const search = normalize(productSearch);
    return productsWithStock
      .filter((product) => normalize(product.type) !== "container")
      .filter((product) => isOilProduct(product) || isReadyProduct(product))
      .filter((product) => {
        if (selectedCategory === "all") return true;
        if (selectedCategory === "ready") return isReadyProduct(product);
        if (selectedCategory === "musk") return isMuskProduct(product);
        return normalize(product.category).includes(selectedCategory);
      })
      .filter((product) => {
        if (!search) return true;
        return `${product.name || ""} ${product.category || ""} ${product.subCategory || ""}`.toLowerCase().includes(search);
      })
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }, [productsWithStock, productSearch, selectedCategory]);

  const filteredReturnedItems = useMemo(() => returnedItems.filter((item) =>
    !replacementCart.some((cartItem) => cartItem.returnedItemId === item.id)
  ), [returnedItems, replacementCart]);

  const secondOilProducts = useMemo(() => {
    const search = normalize(secondOilSearch);
    return productsWithStock.filter((product) =>
      product.id !== selectedProduct?.id &&
      isOilProduct(product) &&
      number(inventoryMap[product.id]) + number(returnInventoryCredits.get(product.id)) > 0 &&
      (!search || `${product.name || ""} ${product.category || ""}`.toLowerCase().includes(search))
    );
  }, [productsWithStock, inventoryMap, returnInventoryCredits, selectedProduct, secondOilSearch]);

  const getPrice = (product, size, containerType) => getProductPrice(product, size, containerType, pricing);

  const showProductToast = (message) => {
    setInlineToastText(message);
    setShowInlineToast(true);
  };

  const canFulfillCart = (cart) => {
    const requirements = getRequiredInventory(cart);
    for (const [productId, requirement] of requirements.entries()) {
      const available = number(inventoryMap[productId]) + number(returnInventoryCredits.get(productId));
      if (requirement.quantity > available + 0.000001) {
        return {
          ok: false,
          message: `${t("invoices.exchangeInsufficientStock")}: ${requirement.name} (${money(available, lang)} / ${money(requirement.quantity, lang)})`,
        };
      }
    }
    return { ok: true };
  };

  const addReplacementItem = (rawItem) => {
    const rawQty = isOil(rawItem) ? 1 : Math.max(1, number(rawItem.qty, 1));
    const discountablePrice = isOil(rawItem)
      ? number(rawItem.pricePerMl) * number(rawItem.selectedMl ?? rawItem.oilQty)
      : number(rawItem.price ?? rawItem.unitPrice);
    const maxPieceDiscount = Math.min(50, Math.max(0, discountablePrice));
    const item = {
      ...rawItem,
      qty: rawQty,
      unitDiscount: Math.max(0, Math.min(maxPieceDiscount, number(rawItem.unitDiscount))),
      _exchangeCartId: createRequestId(),
    };
    if (item.isReturned && replacementCart.some((entry) => entry.returnedItemId === item.returnedItemId)) {
      showProductToast(t("invoices.exchangeReturnedAlreadyAdded"));
      return null;
    }
    const nextCart = [...replacementCart, item];
    const stockCheck = canFulfillCart(nextCart);
    if (!stockCheck.ok) {
      toast.error(stockCheck.message);
      return null;
    }
    setReplacementCart(nextCart);
    return item.name || t("invoices.exchangeProduct");
  };

  const openProduct = (product) => {
    setSelectedProduct(product);
    popupState.setContainerType("bottle");
    popupState.setSelectedSize(null);
    popupState.setOilQty(0);
    popupState.setSecondOil(null);
    popupState.setSecondOilQty(0);
    popupState.setPopupStep(null);
    popupState.setEditingItem(null);
    popupState.setShowPopup(true);
  };

  const handleSelectProduct = (product) => {
    if (!product?.id) return;
    if (isReadyProduct(product)) {
      const productPrice = number(product.sellingPrice ?? product.price);
      if (productPrice <= 0) {
        toast.error(t("products.noPrice"));
        return;
      }
      const original = normalize(product.type) === "original";
      const readyName = product.customCategoryName || product.categoryName || product.category || t("products.ready");
      addReplacementItem({
        ...product,
        size: original ? t("products.standard") : t("products.ready"),
        containerType: original ? "original" : "Ready",
        containerName: original ? t("products.original") : readyName,
        containerId: null,
        oilQty: 0,
        qty: 1,
        price: productPrice,
        unitPrice: productPrice,
        unitDiscount: 0,
        isReturned: false,
      });
      return;
    }
    if (number(inventoryMap[product.id]) + number(returnInventoryCredits.get(product.id)) <= 0) {
      toast.error(t("products.outOfStock"));
      return;
    }
    openProduct(product);
  };

  const addReturnedStockItem = (item) => {
    if (!item?.id || number(item.price) <= 0) {
      toast.error(t("invoices.exchangeReturnedItemUnavailable"));
      return;
    }
    addReplacementItem({
      id: item.productId,
      productId: item.productId,
      name: item.name,
      category: item.category || "",
      type: item.type || "",
      itemType: "BLENDED_ITEM",
      saleMode: "BOTTLE",
      price: number(item.price),
      unitPrice: number(item.price),
      qty: 1,
      unitDiscount: 0,
      containerType: item.containerType || "bottle",
      containerName: item.containerName || item.size || item.containerType || "",
      size: item.size || "",
      containerId: item.containerId || null,
      oilComponents: Array.isArray(item.oilComponents) ? item.oilComponents : [],
      oilQty: number(item.oilQty),
      oilQtyML: number(item.oilQty),
      isReturned: true,
      returnedItemId: item.id,
      returnId: item.returnId || null,
    });
  };

  const updateCartLine = (cartId, patch) => {
    setReplacementCart((current) => {
      const next = current.map((item) => item._exchangeCartId === cartId ? { ...item, ...patch } : item);
      const stockCheck = canFulfillCart(next);
      if (!stockCheck.ok) {
        toast.error(stockCheck.message);
        return current;
      }
      return next;
    });
  };

  const removeCartLine = (cartId) => {
    setReplacementCart((current) => current.filter((item) => item._exchangeCartId !== cartId));
  };

  const getReturnType = (item) => {
    if (isOil(item)) return t("invoices.exchangePureOil");
    return isReadyContainer(item.containerType) ? t("invoices.exchangeReadyProduct") : t("invoices.exchangeBlendedProduct");
  };

  const handleClose = () => {
    if (submitting) return;
    if (popupState.showPopup) popupState.setShowPopup(false);
    if (showSecondOilPicker) setShowSecondOilPicker(false);
    onClose?.();
  };

  const submitExchange = async () => {
    if (submitting) return;
    if (!selectedInvoice?.id || !selectedInvoice?.branchId) {
      toast.error(t("invoices.exchangeInvoiceUnavailable"));
      return;
    }
    if (!selectedReturnLines.length || !replacementCart.length) {
      toast.error(t("invoices.exchangeSelectBothSides"));
      return;
    }
    if (!selectedInvoice.employeeId) {
      toast.error(t("invoices.exchangeEmployeeMissing"));
      return;
    }
    const stockCheck = canFulfillCart(replacementCart);
    if (!stockCheck.ok) {
      toast.error(stockCheck.message);
      return;
    }

    const requestItems = selectedReturnLines.map((line) => ({
      ...line.selector,
      returnQty: number(selectedReturnQuantities[line.itemIndex]),
    }));
    const requestCart = replacementCart.map((item) => ({
      id: item.id,
      name: item.name,
      itemType: item.itemType || "BLENDED_ITEM",
      saleMode: item.saleMode || "UNKNOWN",
      isReturned: Boolean(item.isReturned),
      returnedItemId: item.returnedItemId || null,
      returnId: item.returnId || null,
      oilId: item.oilId || item.id || null,
      oilName: item.oilName || item.name || "",
      oilCategory: item.oilCategory || "",
      oilQtyML: number(item.oilQtyML ?? item.oilQty),
      oilComponents: Array.isArray(item.oilComponents) ? item.oilComponents : [],
      size: item.size || "",
      containerType: item.containerType || "unknown",
      containerName: item.containerName || "",
      containerId: item.containerId || null,
      qty: number(item.qty, 1),
      unitPrice: number(item.unitPrice ?? item.price),
      price: number(item.price),
      unitDiscount: number(item.unitDiscount),
      oilCostPerML: number(item.oilCostPerML),
      oilCost: number(item.oilCost),
      containerCost: number(item.containerCost),
      overheadCost: number(item.overheadCost),
      unitCost: number(item.unitCost),
      profit: number(item.profit),
      margin: number(item.margin),
      oilQty: number(item.oilQty),
      selectedMl: item.selectedMl ?? null,
      pricePerMl: number(item.pricePerMl),
    }));
    const payload = {
      invoiceId: selectedInvoice.id,
      employeeId: selectedInvoice.employeeId,
      items: requestItems,
      cart: requestCart,
      invoiceDiscount: isOwner ? replacementTotals.invoiceDiscount : 0,
      settlementMethod,
    };
    const fingerprint = JSON.stringify(payload);
    if (requestIdentityRef.current.fingerprint !== fingerprint || !requestIdentityRef.current.id) {
      requestIdentityRef.current = { fingerprint, id: createRequestId() };
    }

    setSubmitting(true);
    try {
      const exchangeInvoice = httpsCallable(functions, "exchangeInvoice");
      const response = await exchangeInvoice({ ...payload, requestId: requestIdentityRef.current.id });
      const result = response.data || {};
      const exchange = result.exchange;
      if (!result.success || !exchange?.exchangeId) {
        throw new Error(t("invoices.exchangeNotConfirmed"));
      }

      const returnedQtyNow = selectedReturnLines.reduce((sum, line) => sum + (line.isOil ? 0 : number(selectedReturnQuantities[line.itemIndex])), 0);
      const returnedMlNow = selectedReturnLines.reduce((sum, line) => sum + (line.isOil ? number(selectedReturnQuantities[line.itemIndex]) : 0), 0);
      const nextRefundedAmount = roundMoney(number(selectedInvoice.refundedAmount ?? selectedInvoice.returnedTotal) + number(exchange.returnAmount));
      const originalNetTotal = number(selectedInvoice.total, number(selectedInvoice.newTotal) + number(selectedInvoice.refundedAmount ?? selectedInvoice.returnedTotal));
      const changes = {
        hasExchange: true,
        exchangedQty: number(selectedInvoice.exchangedQty) + returnedQtyNow,
        exchangedMl: number(selectedInvoice.exchangedMl) + returnedMlNow,
        exchangedAmount: roundMoney(number(selectedInvoice.exchangedAmount) + number(exchange.returnAmount)),
        refundedQty: number(selectedInvoice.refundedQty) + returnedQtyNow,
        refundedMl: number(selectedInvoice.refundedMl) + returnedMlNow,
        refundedAmount: nextRefundedAmount,
        returnedTotal: nextRefundedAmount,
        newTotal: Math.max(0, roundMoney(originalNetTotal - nextRefundedAmount)),
        lastExchangeId: exchange.exchangeId,
        lastExchangeDate: new Date(),
      };
      setInvoices?.((previous) => previous.map((invoice) =>
        invoice.id === selectedInvoice.id ? { ...invoice, ...changes } : invoice
      ));
      setSelectedInvoice?.((previous) => previous ? { ...previous, ...changes } : previous);

      // Refresh the source invoice's return ledger after the callable commits.
      try {
        const filters = [
          where("invoiceDocId", "==", selectedInvoice.id),
          where("branchId", "==", selectedInvoice.branchId),
        ];
        if (selectedInvoice.employeeId) filters.push(where("employeeId", "==", selectedInvoice.employeeId));
        const snapshot = await getDocs(query(collection(db, "returns"), ...filters));
        setPreviousReturns?.(snapshot.docs.map((document) => ({ id: document.id, ...document.data() })));
      } catch (refreshError) {
        console.warn("Exchange committed; invoice return history refresh failed:", refreshError);
      }

      const cashAmount = number(exchange.settlement?.cashAmount);
      const settledBy = t(`common.${exchange.settlement?.method || exchange.settlement?.paymentMethod || "cash"}`);
      if (exchange.settlement?.cashDirection === "in" && cashAmount > 0) {
        toast.success(`${t("invoices.exchangeSuccess")} · ${t("invoices.exchangeCustomerPays")} ${money(cashAmount, lang)} ${currency(lang)} · ${settledBy}`);
      } else if (exchange.settlement?.cashDirection === "out" && cashAmount > 0) {
        toast.success(`${t("invoices.exchangeSuccess")} · ${t("invoices.exchangeCashRefund")} ${money(cashAmount, lang)} ${currency(lang)} · ${settledBy}`);
      } else {
        toast.success(`${t("invoices.exchangeSuccess")} · ${t("invoices.exchangeNoCashDifference")}`);
      }
      requestIdentityRef.current = { fingerprint: "", id: "" };
      onClose?.();
    } catch (error) {
      console.error("Invoice exchange failed:", error);
      toast.error(error || t("common.error"));
    } finally {
      setSubmitting(false);
    }
  };

  if (!open || !selectedInvoice) return null;

  const handleReturnQuantityChange = (line, value) => {
    const parsed = value === "" ? 0 : Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const safe = Math.min(line.availableQuantity, line.isOil ? parsed : Math.floor(parsed));
    setSelectedReturnQuantities((previous) => ({
      ...previous,
      [line.itemIndex]: safe,
    }));
  };

  const visibleReturnLines = returnLines.filter((line) => {
    const term = normalize(returnSearch);
    if (!term) return true;
    return `${line.item.name || ""} ${line.item.size || ""} ${line.item.containerName || ""}`.toLowerCase().includes(term);
  });

  const replacementCategories = [
    ["all", t("invoices.exchangeAllCategories")],
    ["french", t("products.french")],
    ["oriental", t("products.oriental")],
    ["musk", t("products.musk")],
    ["ready", t("invoices.exchangeReadyProduct")],
  ];

  const handleProductCard = (product) => {
    if (isReadyProduct(product)) {
      const available = number(product.quantity) + number(returnInventoryCredits.get(product.id));
      if (available <= 0) {
        toast.error(t("products.outOfStock"));
        return;
      }
      handleSelectProduct(product);
      return;
    }
    if (number(inventoryMap[product.id]) + number(returnInventoryCredits.get(product.id)) <= 0) {
      toast.error(t("products.outOfStock"));
      return;
    }
    handleSelectProduct(product);
  };

  const popupContextValue = {
    theme: appTheme,
    t,
    lang,
    isMobile,
    selectedBranch: { id: branchId },
    productsWithStock,
    inventoryMap,
    getPrice,
    addToCart: addReplacementItem,
    updateCartItem: () => null,
    setToastText: setInlineToastText,
    setShowToast: setShowInlineToast,
  };

  const returnAmount = returnPreview.returnAmount;
  const cashDifference = settlementDifference;
  const canSubmit = selectedReturnLines.length > 0 && replacementCart.length > 0 && returnAmount > 0 && !submitting;

  return createPortal(
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9600,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isMobile ? 0 : 16,
        background: "color-mix(in srgb, var(--aps-text) 52%, transparent)",
        backdropFilter: "blur(4px)",
      }}
    >
      <div
        dir={lang === "ar" ? "rtl" : "ltr"}
        role="dialog"
        aria-modal="true"
        aria-label={t("invoices.exchangeTitle")}
        style={{
          width: isMobile ? "100%" : "min(1120px, calc(100vw - 32px))",
          height: isMobile ? "100dvh" : "min(94vh, 920px)",
          maxHeight: isMobile ? "100dvh" : "94vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderRadius: isMobile ? 0 : 22,
          background: appTheme.colors.background,
          color: appTheme.colors.text,
          boxShadow: "0 28px 90px color-mix(in srgb, var(--aps-text) 28%, transparent)",
        }}
      >
        <header style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
          padding: isMobile ? "13px 15px" : "17px 22px",
          borderBottom: `1px solid ${appTheme.colors.border}`,
          background: appTheme.colors.card,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <div style={{ width: 42, height: 42, borderRadius: 13, display: "grid", placeItems: "center", background: appTheme.colors.primarySoft || appTheme.colors.secondary, color: appTheme.colors.primary, flexShrink: 0 }}>
              <Repeat2 size={21} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: isMobile ? 16 : 19 }}>{t("invoices.exchangeTitle")}</div>
              <div style={{ marginTop: 3, fontSize: 12, color: appTheme.colors.textSecondary, overflowWrap: "anywhere" }}>
                {selectedInvoice.invoiceNumber || selectedInvoice.id} · {selectedInvoice.customerName || t("customers.customer")}
              </div>
            </div>
          </div>
          <button type="button" onClick={handleClose} disabled={submitting} aria-label={lang === "ar" ? "إغلاق" : "Close"} style={{ width: 38, height: 38, borderRadius: 11, border: `1px solid ${appTheme.colors.border}`, background: "transparent", color: appTheme.colors.text, cursor: submitting ? "not-allowed" : "pointer", flexShrink: 0 }}>
            <X size={18} />
          </button>
        </header>

        <div style={{ flex: 1, overflowY: "auto", minHeight: 0, padding: isMobile ? 12 : 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 0.95fr) minmax(0, 1.05fr)", gap: 14, alignItems: "start" }}>
            {/* Returned invoice items */}
            <section style={{ border: `1px solid ${appTheme.colors.border}`, borderRadius: 17, background: appTheme.colors.card, overflow: "hidden" }}>
              <div style={{ padding: 15, borderBottom: `1px solid ${appTheme.colors.border}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 9, fontWeight: 800 }}>
                    <ArrowDownLeft color={appTheme.colors.warning} size={18} /> {t("invoices.exchangeReturnItems")}
                  </div>
                  <span style={{ fontSize: 11, color: appTheme.colors.textSecondary }}>{formatInteger(selectedReturnLines.length, lang)} {t("invoices.exchangeSelected")}</span>
                </div>
                <p style={{ margin: "6px 0 0", fontSize: 12, color: appTheme.colors.textSecondary, lineHeight: 1.6 }}>{t("invoices.exchangeReturnHint")}</p>
                <div style={{ marginTop: 11 }}>
                  <AppInput value={returnSearch} onChange={(event) => setReturnSearch(event.target.value)} placeholder={t("invoices.exchangeSearchInvoiceItems")} startIcon={<Search size={16} />} />
                </div>
              </div>

              <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 9, maxHeight: isMobile ? 330 : 430, overflowY: "auto" }}>
                {visibleReturnLines.map((line) => {
                  const item = line.item;
                  const selectedQty = number(selectedReturnQuantities[line.itemIndex]);
                  const available = line.availableQuantity;
                  const lineAmount = isOil(item)
                    ? number(item.pricePerMl) * number(item.selectedMl ?? item.oilQty)
                    : number(item.price) * number(item.qty);
                  const itemType = getReturnType(item);
                  return (
                    <div key={`${item.saleLineId || line.itemIndex}`} style={{ border: `1px solid ${selectedQty > 0 ? appTheme.colors.primary : appTheme.colors.border}`, borderRadius: 13, padding: 11, background: selectedQty > 0 ? "color-mix(in srgb, var(--aps-primary) 5%, var(--aps-surface))" : appTheme.colors.background }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 750, fontSize: 13, lineHeight: 1.5 }}>{item.name || item.productName || t("invoices.exchangeProduct")}</div>
                          <div style={{ fontSize: 11, color: appTheme.colors.textSecondary, marginTop: 3 }}>{item.containerName || item.size || item.containerType || "-"} · {itemType}</div>
                          <div style={{ fontSize: 11, color: appTheme.colors.textSecondary, marginTop: 4 }}>
                            {t("invoices.exchangeGrossOriginalValue")}: {money(lineAmount, lang)} {currency(lang)}
                          </div>
                        </div>
                        <div style={{ width: 112, flexShrink: 0 }}>
                          <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 5 }}>{t("invoices.exchangeReturnQuantity")}</label>
                          <input
                            type="number"
                            min="0"
                            max={available}
                            step={line.isOil ? "0.01" : "1"}
                            value={selectedQty || ""}
                            disabled={available <= 0 || submitting}
                            placeholder="0"
                            onChange={(event) => handleReturnQuantityChange(line, event.target.value)}
                            style={{ width: "100%", height: 38, padding: "0 9px", borderRadius: 9, border: `1px solid ${appTheme.colors.border}`, background: appTheme.colors.card, color: appTheme.colors.text, fontWeight: 700, direction: "ltr" }}
                          />
                        </div>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 9, fontSize: 11 }}>
                        <span style={{ color: available > 0 ? appTheme.colors.success : appTheme.colors.textSecondary }}>
                          {available > 0 ? `${t("invoices.exchangeAvailable")}: ${money(available, lang)}${line.isOil ? ` ${t("common.ml")}` : ""}` : t("invoices.exchangeNoQuantityAvailable")}
                        </span>
                        {line.alreadyReturned > 0 && <span style={{ color: appTheme.colors.textSecondary }}>{t("invoices.exchangePreviouslyReturned")}: {money(line.alreadyReturned, lang)}</span>}
                      </div>
                    </div>
                  );
                })}
                {!visibleReturnLines.length && <div style={{ padding: 24, color: appTheme.colors.textSecondary, textAlign: "center", fontSize: 13 }}>{t("invoices.exchangeNoInvoiceItems")}</div>}
              </div>
              <div style={{ padding: 13, borderTop: `1px solid ${appTheme.colors.border}`, background: appTheme.colors.cardSoft, display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                <span style={{ color: appTheme.colors.textSecondary, fontSize: 12 }}>{t("invoices.exchangeReturnCredit")}</span>
                <strong style={{ color: appTheme.colors.warning, fontSize: 16, direction: "ltr" }}>{money(returnAmount, lang)} {currency(lang)}</strong>
              </div>
            </section>

            {/* Replacement items */}
            <section style={{ border: `1px solid ${appTheme.colors.border}`, borderRadius: 17, background: appTheme.colors.card, overflow: "hidden" }}>
              <div style={{ padding: 15, borderBottom: `1px solid ${appTheme.colors.border}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 9, fontWeight: 800 }}>
                    <ArrowUpRight color={appTheme.colors.success} size={18} /> {t("invoices.exchangeReplacementItems")}
                  </div>
                  <span style={{ fontSize: 11, color: appTheme.colors.textSecondary }}>{formatInteger(replacementCart.length, lang)} {t("invoices.exchangeSelected")}</span>
                </div>
                <p style={{ margin: "6px 0 0", fontSize: 12, color: appTheme.colors.textSecondary, lineHeight: 1.6 }}>{t("invoices.exchangeReplacementHint")}</p>
                <div style={{ marginTop: 11 }}>
                  <AppInput value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder={t("invoices.exchangeSearchProducts")} startIcon={<Search size={16} />} />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  {replacementCategories.map(([key, label]) => (
                    <button key={key} type="button" onClick={() => setSelectedCategory(key)} style={{ border: `1px solid ${selectedCategory === key ? appTheme.colors.primary : appTheme.colors.border}`, background: selectedCategory === key ? appTheme.colors.primary : appTheme.colors.cardSoft, color: selectedCategory === key ? "var(--aps-surface)" : appTheme.colors.text, borderRadius: 999, padding: "6px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>{label}</button>
                  ))}
                </div>
              </div>

              <div style={{ padding: 12, maxHeight: isMobile ? 300 : 350, overflowY: "auto" }}>
                {loadingProducts ? (
                  <div style={{ padding: 22, textAlign: "center", color: appTheme.colors.textSecondary, fontSize: 13 }}>{t("common.loading")}</div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 8 }}>
                    {selectableProducts.map((product) => {
                      const stock = number(inventoryMap[product.id]) + number(returnInventoryCredits.get(product.id));
                      const ready = isReadyProduct(product);
                      const price = number(product.sellingPrice ?? product.price);
                      const disabled = stock <= 0 || (ready && price <= 0);
                      return (
                        <button key={product.id} type="button" disabled={disabled} onClick={() => handleProductCard(product)} style={{ minWidth: 0, minHeight: 88, padding: 11, textAlign: "start", borderRadius: 12, border: `1px solid ${appTheme.colors.border}`, background: appTheme.colors.background, color: appTheme.colors.text, opacity: disabled ? 0.48 : 1, cursor: disabled ? "not-allowed" : "pointer", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 9 }}>
                          <span style={{ fontSize: 12, fontWeight: 750, lineHeight: 1.45 }}>{product.name}</span>
                          <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, fontSize: 10, color: appTheme.colors.textSecondary }}>
                            <span>{localizeProductCategory(product.category || product.subCategory || "", t)}</span>
                            <span style={{ color: stock > 0 ? appTheme.colors.success : appTheme.colors.danger }}>{formatInteger(stock, lang)}</span>
                          </span>
                          <span style={{ fontSize: 10, color: appTheme.colors.primary, fontWeight: 750 }}>{ready ? `${money(price, lang)} ${currency(lang)}` : t("invoices.exchangeChooseSize")}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {!loadingProducts && !selectableProducts.length && <div style={{ padding: 22, textAlign: "center", color: appTheme.colors.textSecondary, fontSize: 13 }}>{t("invoices.exchangeNoProducts")}</div>}
              </div>

              <div style={{ borderTop: `1px solid ${appTheme.colors.border}`, padding: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 9 }}>
                  <strong style={{ fontSize: 13 }}>{t("invoices.exchangeCartTitle")}</strong>
                  <span style={{ fontSize: 11, color: appTheme.colors.textSecondary }}>{formatInteger(replacementCart.length, lang)} {t("invoices.exchangeItemsCount")}</span>
                </div>
                {replacementCart.length ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 250, overflowY: "auto" }}>
                    {replacementCart.map((item) => {
                      const oil = isOil(item);
                      const itemQty = oil ? 1 : Math.max(1, number(item.qty, 1));
                      const discountableUnitPrice = oil
                        ? number(item.pricePerMl) * number(item.selectedMl ?? item.oilQty)
                        : number(item.price ?? item.unitPrice);
                      const maxPieceDiscount = Math.min(50, Math.max(0, discountableUnitPrice));
                      const safeUnitDiscount = Math.min(maxPieceDiscount, Math.max(0, number(item.unitDiscount)));
                      const gross = oil ? discountableUnitPrice : number(item.price) * itemQty;
                      const discount = safeUnitDiscount * (oil ? 1 : itemQty);
                      return (
                        <div key={item._exchangeCartId} style={{ padding: 10, border: `1px solid ${appTheme.colors.border}`, borderRadius: 11, background: appTheme.colors.background }}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 12, fontWeight: 750 }}>{item.name}</div>
                              <div style={{ fontSize: 10, color: appTheme.colors.textSecondary, marginTop: 3 }}>{item.containerName || item.size || item.containerType}</div>
                              {item.isReturned && <div style={{ fontSize: 10, color: appTheme.colors.warning, marginTop: 3 }}>{t("invoices.exchangeFromReturnedStock")}</div>}
                            </div>
                            <button type="button" onClick={() => removeCartLine(item._exchangeCartId)} disabled={submitting} aria-label={t("common.remove")} style={{ border: 0, background: "transparent", color: appTheme.colors.danger, cursor: "pointer", alignSelf: "start" }}><Trash2 size={16} /></button>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 9 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                              {!oil && !item.isReturned && <>
                                <span style={{ fontSize: 10, color: appTheme.colors.textSecondary }}>{t("invoice.quantity")}</span>
                                <input type="number" min="1" step="1" value={itemQty} disabled={submitting} onChange={(event) => {
                                  const next = Math.max(1, Math.floor(number(event.target.value, 1)));
                                  updateCartLine(item._exchangeCartId, { qty: next });
                                }} style={{ width: 55, height: 30, padding: "0 6px", borderRadius: 7, border: `1px solid ${appTheme.colors.border}`, background: appTheme.colors.card, color: appTheme.colors.text, direction: "ltr" }} />
                              </>}
                              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: appTheme.colors.textSecondary }}>
                                {t("invoices.exchangeItemDiscount")}
                                <input type="number" min="0" max={maxPieceDiscount} step="0.01" value={safeUnitDiscount || ""} placeholder="0" disabled={submitting} onChange={(event) => {
                                  const next = event.target.value === "" ? 0 : Math.max(0, Math.min(maxPieceDiscount, number(event.target.value)));
                                  updateCartLine(item._exchangeCartId, { unitDiscount: next });
                                }} style={{ width: 55, height: 30, padding: "0 6px", borderRadius: 7, border: `1px solid ${appTheme.colors.border}`, background: appTheme.colors.card, color: appTheme.colors.text, direction: "ltr" }} />
                              </label>
                            </div>
                            <strong style={{ fontSize: 12, direction: "ltr" }}>{money(Math.max(0, gross - discount), lang)} {currency(lang)}</strong>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ padding: 15, textAlign: "center", border: `1px dashed ${appTheme.colors.border}`, borderRadius: 10, color: appTheme.colors.textSecondary, fontSize: 12 }}>
                    <ShoppingBag size={19} style={{ marginBottom: 5 }} />
                    <div>{t("invoices.exchangeNoReplacementItems")}</div>
                  </div>
                )}
                {filteredReturnedItems.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, fontWeight: 750, marginBottom: 7 }}><Package size={15} /> {t("invoices.exchangeReturnedStock")}</div>
                    <AppInput value={returnedStockSearch} onChange={(event) => setReturnedStockSearch(event.target.value)} placeholder={t("invoices.exchangeSearchReturnedStock")} />
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 7 }}>
                      {filteredReturnedItems.filter((item) => {
                        const term = normalize(returnedStockSearch);
                        return !term || `${item.name || ""} ${item.containerName || ""} ${item.size || ""}`.toLowerCase().includes(term);
                      }).slice(0, 8).map((item) => (
                        <div key={item.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 9px", borderRadius: 9, background: appTheme.colors.cardSoft }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 11, fontWeight: 700 }}>{item.name}</div>
                            <div style={{ fontSize: 10, color: appTheme.colors.textSecondary }}>{item.containerName || item.size || item.containerType} · {money(item.price, lang)} {currency(lang)}</div>
                          </div>
                          <button type="button" onClick={() => addReturnedStockItem(item)} disabled={submitting} style={{ width: 32, height: 32, borderRadius: 8, border: `1px solid ${appTheme.colors.border}`, background: appTheme.colors.card, color: appTheme.colors.primary, cursor: "pointer", flexShrink: 0 }}><Plus size={16} /></button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Financial settlement */}
          <section style={{ marginTop: 14, border: `1px solid ${appTheme.colors.border}`, borderRadius: 17, background: appTheme.colors.card, padding: isMobile ? 13 : 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, marginBottom: 12 }}>
              <ShoppingBag size={17} color={appTheme.colors.primary} /> {t("invoices.exchangeSettlement")}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4,minmax(0,1fr))", gap: 9 }}>
              <div style={{ padding: 11, borderRadius: 11, background: appTheme.colors.cardSoft }}>
                <div style={{ fontSize: 10, color: appTheme.colors.textSecondary }}>{t("invoices.exchangeReturnCredit")}</div>
                <div style={{ marginTop: 5, fontWeight: 800, color: appTheme.colors.warning, direction: "ltr", textAlign: lang === "ar" ? "right" : "left" }}>{money(returnAmount, lang)} {currency(lang)}</div>
              </div>
              <div style={{ padding: 11, borderRadius: 11, background: appTheme.colors.cardSoft }}>
                <div style={{ fontSize: 10, color: appTheme.colors.textSecondary }}>{t("invoices.exchangeReplacementValue")}</div>
                <div style={{ marginTop: 5, fontWeight: 800, direction: "ltr", textAlign: lang === "ar" ? "right" : "left" }}>{money(replacementTotals.total, lang)} {currency(lang)}</div>
              </div>
              <div style={{ padding: 11, borderRadius: 11, background: appTheme.colors.cardSoft }}>
                <div style={{ fontSize: 10, color: appTheme.colors.textSecondary }}>{t("invoices.exchangeItemDiscounts")}</div>
                <div style={{ marginTop: 5, fontWeight: 800, direction: "ltr", textAlign: lang === "ar" ? "right" : "left" }}>{money(replacementTotals.itemDiscountTotal, lang)} {currency(lang)}</div>
              </div>
              <div style={{ padding: 11, borderRadius: 11, background: appTheme.colors.cardSoft }}>
                <div style={{ fontSize: 10, color: appTheme.colors.textSecondary }}>{t("invoices.exchangeInvoiceDiscount")}</div>
                {isOwner ? (
                  <input type="number" min="0" max={replacementTotals.maxInvoiceDiscount} step="0.01" value={invoiceDiscountInput} onChange={(event) => setInvoiceDiscountInput(event.target.value)} placeholder="0" disabled={submitting || replacementCart.length === 0} style={{ width: "100%", marginTop: 4, height: 30, border: `1px solid ${appTheme.colors.border}`, borderRadius: 7, background: appTheme.colors.background, color: appTheme.colors.text, padding: "0 7px", direction: "ltr" }} />
                ) : (
                  <div style={{ marginTop: 5, fontWeight: 800, direction: "ltr", textAlign: lang === "ar" ? "right" : "left" }}>{money(0, lang)} {currency(lang)}</div>
                )}
              </div>
            </div>

            <div style={{ marginTop: 12, padding: 13, borderRadius: 12, background: cashDifference > 0.009
              ? "color-mix(in srgb, var(--aps-success) 9%, var(--aps-surface))"
              : cashDifference < -0.009
                ? "color-mix(in srgb, var(--aps-warning) 10%, var(--aps-surface))"
                : appTheme.colors.cardSoft,
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 11, color: appTheme.colors.textSecondary }}>{cashDifference > 0.009 ? t("invoices.exchangeCustomerPays") : cashDifference < -0.009 ? t("invoices.exchangeCashRefund") : t("invoices.exchangeNoCashDifference")}</div>
                  <div style={{ fontSize: 11, color: appTheme.colors.textSecondary, marginTop: 3 }}>{t("invoices.exchangeSettlementMethodHint")}</div>
                </div>
                <div style={{ fontSize: isMobile ? 21 : 25, fontWeight: 850, color: cashDifference > 0.009 ? appTheme.colors.success : cashDifference < -0.009 ? appTheme.colors.warning : appTheme.colors.text, direction: "ltr" }}>
                  {money(Math.abs(cashDifference), lang)} {currency(lang)}
                </div>
              </div>
              {Math.abs(cashDifference) > 0.009 && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: appTheme.colors.text, marginBottom: 7 }}>
                    {cashDifference > 0 ? t("invoices.exchangeCollectMethod") : t("invoices.exchangeRefundMethod")}
                  </div>
                  <div role="group" aria-label={cashDifference > 0 ? t("invoices.exchangeCollectMethod") : t("invoices.exchangeRefundMethod")} style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 7 }}>
                    {[
                      { value: "cash", label: t("common.cash") },
                      { value: "visa", label: t("common.visa") },
                      { value: "instapay", label: t("common.instapay") },
                    ].map((option) => {
                      const selected = settlementMethod === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={selected}
                          disabled={submitting}
                          onClick={() => setSettlementMethod(option.value)}
                          style={{
                            minHeight: 38,
                            borderRadius: 9,
                            border: `1px solid ${selected ? appTheme.colors.primary : appTheme.colors.border}`,
                            background: selected ? `color-mix(in srgb, ${appTheme.colors.primary} 12%, ${appTheme.colors.card})` : appTheme.colors.card,
                            color: selected ? appTheme.colors.primary : appTheme.colors.text,
                            fontWeight: selected ? 800 : 600,
                            cursor: submitting ? "not-allowed" : "pointer",
                          }}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div style={{ marginTop: 8, fontSize: 11, color: appTheme.colors.textSecondary, lineHeight: 1.7 }}>
              {t("invoices.exchangeDiscountNote")}
            </div>
          </section>
        </div>

        <footer style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: isMobile ? "11px 12px" : "14px 20px", borderTop: `1px solid ${appTheme.colors.border}`, background: appTheme.colors.card }}>
          <div style={{ fontSize: 11, color: appTheme.colors.textSecondary, minWidth: 0 }}>
            {exchangeHistory.length > 0
              ? `${t("invoices.exchangePreviousCount")}: ${formatInteger(exchangeHistory.length, lang)}`
              : t("invoices.exchangeFirstTime")}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <AppButton variant="secondary" size="md" onClick={handleClose} disabled={submitting}>{t("common.close")}</AppButton>
            <AppButton size="md" onClick={submitExchange} disabled={!canSubmit} loading={submitting} leftIcon={<Check size={16} />}>{t("invoices.exchangeConfirm")}</AppButton>
          </div>
        </footer>
      </div>

      <SalesProvider value={popupContextValue}>
        <ProductPopup
          selectedProduct={selectedProduct}
          setSubTab={() => {}}
          setMainTab={() => {}}
          isMusk={isMuskProduct(selectedProduct)}
          popupState={popupState}
          onAddSecondOil={() => {
            setSecondOilSearch("");
            setShowSecondOilPicker(true);
          }}
        />
      </SalesProvider>

      {showSecondOilPicker && createPortal(
        <div style={{ position: "fixed", inset: 0, zIndex: 11000, background: "color-mix(in srgb, var(--aps-text) 50%, transparent)", display: "grid", placeItems: "center", padding: 16 }} onClick={(event) => { if (event.target === event.currentTarget) setShowSecondOilPicker(false); }}>
          <div dir={lang === "ar" ? "rtl" : "ltr"} style={{ width: "min(520px, 100%)", maxHeight: "80vh", overflow: "hidden", background: appTheme.colors.card, color: appTheme.colors.text, borderRadius: 17, boxShadow: appTheme.shadow.xl }}>
            <div style={{ padding: 14, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, borderBottom: `1px solid ${appTheme.colors.border}` }}>
              <strong>{t("invoices.exchangeChooseSecondOil")}</strong>
              <button type="button" onClick={() => setShowSecondOilPicker(false)} style={{ border: 0, background: "transparent", color: appTheme.colors.text }}><X size={18} /></button>
            </div>
            <div style={{ padding: 12 }}><AppInput value={secondOilSearch} onChange={(event) => setSecondOilSearch(event.target.value)} placeholder={t("invoices.exchangeSearchProducts")} startIcon={<Search size={16} />} /></div>
            <div style={{ padding: 12, paddingTop: 0, display: "flex", flexDirection: "column", gap: 7, maxHeight: "55vh", overflowY: "auto" }}>
              {secondOilProducts.map((product) => (
                <button key={product.id} type="button" onClick={() => {
                  popupState.setSecondOil(product);
                  popupState.setSecondOilQty(0);
                  setShowSecondOilPicker(false);
                }} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: 11, borderRadius: 10, border: `1px solid ${appTheme.colors.border}`, background: appTheme.colors.background, color: appTheme.colors.text, textAlign: "start" }}>
                  <span><strong style={{ display: "block", fontSize: 12 }}>{product.name}</strong><small style={{ color: appTheme.colors.textSecondary }}>{localizeProductCategory(product.category, t)}</small></span>
                  <span style={{ color: appTheme.colors.success, fontSize: 11 }}>{number(inventoryMap[product.id]) + number(returnInventoryCredits.get(product.id))}</span>
                </button>
              ))}
              {!secondOilProducts.length && <div style={{ padding: 18, textAlign: "center", color: appTheme.colors.textSecondary, fontSize: 12 }}>{t("invoices.exchangeNoSecondOil")}</div>}
            </div>
          </div>
        </div>,
        document.body
      )}

      <AppToast mounted showToast={showInlineToast} toastText={inlineToastText} lang={lang} theme={appTheme} />
    </div>,
    document.body
  );
}

export default ExchangeModal;
