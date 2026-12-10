import { getReturnAmount } from "../../utils/returnAmount.js";
import { isExchangeReplacementSale } from "../../utils/exchangeRecords.js";

  import { db } from "../../firebaseDb";
  import useInvoices from "./hooks/useInvoices";
  import { useEffect, useState, useMemo, useCallback } from "react";
  import printInvoice from "./utils/printInvoice";
  import AppPageHeader from "../../components/ui/AppPageHeader";
import AppFilterBar from "../../components/ui/AppFilterBar";
  import {
  doc,
  increment,
  getDoc,
  getDocs,
  updateDoc,
  serverTimestamp,
  writeBatch,
  runTransaction,
  query,
  where,
  collection,
} from "firebase/firestore";
  import {
    useNavigate,
    useParams
  } from "react-router-dom";
  import { useApp } from "../../store/useApp";
  import { theme } from "../../theme";
  import { useTranslate } from "../../useTranslate";
  import toast from "../../utils/localizedToast";
  import InvoiceCards from "./components/InvoiceCards";
  import InvoiceFilters from "./components/InvoiceFilters";
  import InvoiceTable from "./components/InvoiceTable";
  import RefundModal from "./components/RefundModal";
  import CancelModal from "./components/CancelModal";
import ReverseTransactionModal from "./components/ReverseTransactionModal";
  import ExchangeModal from "./components/ExchangeModal";
  import InvoiceDetails from "./components/InvoiceDetails";
  import handleCancel from "./services/cancelInvoice";
import { reverseSaleRefund } from "./services/reverseSaleRefund";
  import useInvoiceFilters from "./hooks/useInvoiceFilters";
  import useFinancialTotals from "./hooks/useFinancialTotals";
  import useInvoiceReturns from "./hooks/useInvoiceReturns";
  import useRefund from "./hooks/useRefund";
  import usePagination from "./hooks/usePagination";
  import useSearch from "./hooks/useSearch";
  import logAction from "../../utils/logAction";
  import { useAuth } from "../../store/useAuth";
  import { getTodayRange, isDateInRange } from "../../utils/dateFilter.js";
import { subscribeBranches } from "../../constants/branches";
import { getEffectiveBranchId } from "../../utils/branchAccess";
  import useResponsive from "./hooks/useResponsive";
  import { ArrowRight, X } from "lucide-react";
  import AppButton from "../../components/ui/AppButton";
import {
  getKey,
  isFullyRefunded,
  formatDate as formatInvoiceDate,
  formatDateTime as formatInvoiceDateTime
} from "./utils/invoiceHelpers";
import useDropdown from "./hooks/useDropdown";
import useReturns from "./hooks/useReturns";
import useExchanges from "./hooks/useExchanges";
import useReturnFilters from "./hooks/useReturnFilters";
import { invoiceMatchesSearch, normalizeInvoiceSearchValue } from "./utils/invoiceItemSearch.js";
import {
  buildExchangeRecordsForDisplay,
  buildExchangeReplacementRows,
} from "./utils/exchangeInvoiceRows.js";
  const branchNameMap = {
  "City Stars": "cityStars",
  "City Stars 2": "cityStars2",
  "Abbas Akkad 1": "abbasAkkad1",
  "Abbas Akkad 2": "abbasAkkad2",
  "Abbas Akkad 3": "abbasAkkad3",
  "El Obour": "elObour",
  "El Rehab": "elRehab",
  "Madinty": "madinty"
};

  export default function Invoices() {
    const { user } = useAuth();
   
    const {
      selectedBranch
    } = useApp();
    const effectiveBranch = getEffectiveBranchId(user, selectedBranch);
    const showBranchFilter =
  user?.role === "owner" &&
  selectedBranch === "all";

    const { t, tt, lang } = useTranslate();
    const formatDate = (value) => formatInvoiceDate(value, lang);
    const formatDateTime = (value) => formatInvoiceDateTime(value, lang);
    const isMobile = useResponsive();
    const [showDetails, setShowDetails] = useState(true);
    const navigate = useNavigate();
    const { id } =
    useParams();
    
    const [branchName, setBranchName] = useState("");
    const [branches, setBranches] = useState([]);
   const {
    invoices:sales,
    loading:loadingSales,
    setInvoices
    }=useInvoices({

branchId:effectiveBranch,

allBranches:
user?.role==="owner" &&
effectiveBranch==="all",
user

});

const {
  returns,
  loadingReturns,
} = useReturns({
  branchId: effectiveBranch,

  allBranches:
    user?.role === "owner" &&
    effectiveBranch === "all",
  user,
});

const { exchanges, loadingExchanges } = useExchanges({
  branchId: effectiveBranch,
  allBranches: user?.role === "owner" && effectiveBranch === "all",
  user,
});

    const routeSelectionKey = id ? `${effectiveBranch}:${id}` : null;
    const routeInvoice = useMemo(
      () => (id ? sales.find((invoice) => invoice.id === id) || null : null),
      [id, sales]
    );
    const [invoiceView, setInvoiceView] = useState({
      routeKey: null,
      invoice: null,
      popupOpen: false,
    });
    const routeSelectionIsCurrent =
      routeSelectionKey !== null && invoiceView.routeKey === routeSelectionKey;
    const selectedInvoice = routeSelectionKey
      ? (routeSelectionIsCurrent ? invoiceView.invoice : routeInvoice)
      : invoiceView.invoice;
    const showInvoicePopup = routeSelectionKey
      ? (routeSelectionIsCurrent ? invoiceView.popupOpen : Boolean(routeInvoice))
      : invoiceView.popupOpen;

    const setSelectedInvoice = useCallback((nextInvoiceOrUpdater) => {
      setInvoiceView((previous) => {
        const isCurrentRoute =
          routeSelectionKey !== null && previous.routeKey === routeSelectionKey;
        const baseInvoice = routeSelectionKey !== null && !isCurrentRoute
          ? routeInvoice
          : previous.invoice;
        const nextInvoice = typeof nextInvoiceOrUpdater === "function"
          ? nextInvoiceOrUpdater(baseInvoice)
          : nextInvoiceOrUpdater;
        const popupOpen = routeSelectionKey !== null && !isCurrentRoute
          ? Boolean(routeInvoice)
          : previous.popupOpen;

        return {
          routeKey: routeSelectionKey,
          invoice: nextInvoice,
          popupOpen,
        };
      });
    }, [routeSelectionKey, routeInvoice]);

    const setShowInvoicePopup = useCallback((nextOpenOrUpdater) => {
      setInvoiceView((previous) => {
        const isCurrentRoute =
          routeSelectionKey !== null && previous.routeKey === routeSelectionKey;
        const invoice = routeSelectionKey !== null && !isCurrentRoute
          ? routeInvoice
          : previous.invoice;
        const currentOpen = routeSelectionKey !== null && !isCurrentRoute
          ? Boolean(routeInvoice)
          : previous.popupOpen;
        const popupOpen = typeof nextOpenOrUpdater === "function"
          ? nextOpenOrUpdater(currentOpen)
          : nextOpenOrUpdater;

        return {
          routeKey: routeSelectionKey,
          invoice,
          popupOpen: Boolean(popupOpen),
        };
      });
    }, [routeSelectionKey, routeInvoice]);
    const todayRange = getTodayRange();
    const [fromDate,setFromDate] =
     useState(todayRange.fromDate);
    const [toDate,setToDate] =
      useState(todayRange.toDate);
    const [action, setAction] = useState("");
    const [showConfirm, setShowConfirm] = useState(false);
    // Exchange state
    const [showRefundPopup, setShowRefundPopup] = useState(false);
    const [showExchangePopup, setShowExchangePopup] = useState(false);
    const [showReverseModal, setShowReverseModal] = useState(false);
    const [reverseReason, setReverseReason] = useState("");
    const [reversing, setReversing] = useState(false);
    const [selectedSeller, setSelectedSeller] = useState("all");

    const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("all");

    const [paymentFilter, setPaymentFilter] = useState("all");
    const [branchFilter, setBranchFilter] = useState("all");
    const [cancelling, setCancelling] = useState(false);
    
    const handleRowHover = (e, active) => {
    if (!active) {
      e.currentTarget.style.transform = "scale(1.01)";
      e.currentTarget.style.boxShadow = "0 8px 20px color-mix(in srgb, var(--aps-text) 10%, transparent)";
    }
  };

  const handleRowLeave = (e) => {
    e.currentTarget.style.transform = "scale(1)";
    e.currentTarget.style.boxShadow = "0 4px 12px color-mix(in srgb, var(--aps-text) 6%, transparent)";
  };

    useEffect(() => {
    const fetchBranch = async () => {
      if (!selectedInvoice?.branchId) return;

      try {
        const ref = doc(db, "branches", selectedInvoice.branchId);
        const snap = await getDoc(ref);

        if (snap.exists()) {
          setBranchName(snap.data().name);
        }
      } catch (e) {
        console.error(e);
      }
    };

    fetchBranch();
  }, [selectedInvoice]);

  useEffect(() => {
    const shouldLockBody =
      showInvoicePopup || showRefundPopup || showExchangePopup || showConfirm;

    const previousOverflow = document.body.style.overflow;
    if (shouldLockBody) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [showInvoicePopup, showRefundPopup, showExchangePopup, showConfirm]);

  useEffect(() => {
    const style = document.createElement("style");

    style.innerHTML = `
      @keyframes pulse {
        0% { opacity: 0.5 }
        50% { opacity: 1 }
        100% { opacity: 0.5 }
      }
    `;

    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);
  useEffect(() => {
  const unsubscribe = subscribeBranches(user, (data) => {
      const visibleBranches = data
        .filter(
          (b) => b.isArchived !== true
        )
        .sort((a, b) =>
          a.name.localeCompare(b.name)
        );

      setBranches(visibleBranches);
    }, (error) => {
      console.error("Invoices: failed to load authorized branches", {
        uid: user?.uid,
        role: user?.role,
        error,
      });
    });

  return () => unsubscribe();
}, [user]);

const {
  dropdownOpen,
  setDropdownOpen,
} = useDropdown();

      const {
  search,
  setSearch,
  searchKey,
} = useSearch();
  const {
  sellers,
  filteredInvoices,
} = useInvoiceFilters({
  sales,
  searchKey,
  selectedSeller,
  paymentFilter,
  invoiceStatusFilter,
  fromDate,
  toDate,

  branchFilter,
  showBranchFilter,
  t,
});
const filteredReturns = useReturnFilters({
  returns,

  searchKey,

  paymentFilter,

  selectedSeller,

  fromDate,
  toDate,

  branchFilter,
  showBranchFilter,
});

// Canonical exchange docs are preferred. Replacement sale documents provide
// a second, persisted source so the table can still reconcile the chain while
// the collection-wide exchange listener catches up.
const exchangeRecordsForDisplay = useMemo(
  () => buildExchangeRecordsForDisplay(exchanges, sales),
  [exchanges, sales]
);
const salesById = useMemo(
  () => new Map(sales.map((sale) => [String(sale.id), sale])),
  [sales]
);

const filteredExchanges = useMemo(() => exchangeRecordsForDisplay.filter((exchange) => {
  const searchableText = normalizeInvoiceSearchValue([
    exchange.sourceInvoiceNumber,
    exchange.replacementInvoiceNumber,
    exchange.rootInvoiceNumber,
    exchange.customerName,
    exchange.employeeName,
    exchange.branchName,
  ].filter(Boolean).join(" "));
  const sourceInvoice = salesById.get(String(exchange.sourceInvoiceId || ""));
  const replacementInvoice = salesById.get(String(exchange.replacementInvoiceId || ""));
  const matchInvoiceItems =
    invoiceMatchesSearch(sourceInvoice, searchKey, t) ||
    invoiceMatchesSearch(replacementInvoice, searchKey, t);

  const matchSearch =
    !searchKey ||
    searchableText.includes(normalizeInvoiceSearchValue(searchKey)) ||
    matchInvoiceItems;
  const matchSeller = selectedSeller === "all" || exchange.employeeName === selectedSeller;
  const matchPayment = paymentFilter === "all" || paymentFilter === "cash";
  const matchBranch = !showBranchFilter || branchFilter === "all" || exchange.branchId === branchFilter;
  const matchDate = isDateInRange(exchange.businessDate || exchange.createdAt, fromDate, toDate);

  return matchSearch && matchSeller && matchPayment && matchBranch && matchDate;
}), [exchangeRecordsForDisplay, salesById, searchKey, t, selectedSeller, paymentFilter, branchFilter, showBranchFilter, fromDate, toDate]);

const combinedRows = useMemo(() => {
  // Ordinary invoices remain normal sale rows. Replacement documents get a
  // dedicated linked row below, avoiding duplicates and making them actionable.
  const saleRows = filteredInvoices
    .filter((sale) => !isExchangeReplacementSale(sale))
    .map((sale) => ({
      ...sale,
      rowType: "sale",
      rowId: `sale-${sale.id}`,
    }));

  const replacementRows = buildExchangeReplacementRows(filteredExchanges, sales);

  // تجميع مستندات المرتجعات حسب returnId
  const returnGroups = new Map();

  filteredReturns.forEach((item) => {
    // Exchange returns have their own linked history and must not appear as a cash-refund row.
    if (item?.isExchange === true || String(item?.type || "").toLowerCase() === "exchange" || item?.exchangeId) return;
    const groupId = item.returnId || item.id;

    if (!returnGroups.has(groupId)) {
      returnGroups.set(groupId, {
        ...item,
        id: groupId,
        rowId: `return-${groupId}`,
        rowType: "return",
        totalRefund: 0,
        totalQuantity: 0,
        products: [],
      });
    }

    const group = returnGroups.get(groupId);

    group.totalRefund += getReturnAmount(item);
    group.totalQuantity += Number(item.quantity || 0);

    if (
      item.productName &&
      !group.products.includes(item.productName)
    ) {
      group.products.push(item.productName);
    }
  });

  const returnRows = Array.from(returnGroups.values()).map(
    (item) => {
      const originalInvoice = sales.find(
        (sale) => sale.id === item.invoiceDocId
      );

      return {
        ...item,
        invoiceNumber:
          item.invoiceId ||
          originalInvoice?.invoiceNumber ||
          "-",
        customerName: originalInvoice?.customerName || "-",
        branchName:
          item.branchName || originalInvoice?.branchName || "-",
        paymentMethod: item.refundPaymentMethod || "cash",
        refundDate: item.refundDate,
        originalInvoice,
      };
    }
  );

  const getTimestamp = (value) => {
    if (!value) return 0;

    if (typeof value.toMillis === "function") {
      return value.toMillis();
    }

    if (value.seconds) {
      return value.seconds * 1000;
    }

    const date = new Date(value).getTime();
    return Number.isNaN(date) ? 0 : date;
  };

  return [...saleRows, ...replacementRows, ...returnRows].sort((a, b) => {
    const dateA = getTimestamp(
      a.rowType === "return"
        ? a.refundDate
        : a.businessDate || a.saleDate || a.createdAt
    );

    const dateB = getTimestamp(
      b.rowType === "return"
        ? b.refundDate
        : b.businessDate || b.saleDate || b.createdAt
    );

    return dateB - dateA;
  });
}, [filteredInvoices, filteredReturns, filteredExchanges, sales]);
 const {
      page,
      setPage,
      paginated,
      totalPages,
    } = usePagination(combinedRows);

    
    const [cancelReason, setCancelReason] = useState("");
    const [cancelReasonType, setCancelReasonType] = useState("");

    //  totals
  const totals = useFinancialTotals({
  sales: filteredInvoices,
  returns: filteredReturns,
  exchanges: filteredExchanges,
});

  

   
  //  Execute Action
    const confirmAction = async () => {
      if (!selectedInvoice) return;

      if (action === "cancel") {
  await handleCancel({
    inv: selectedInvoice,
    reason: cancelReason.trim(),

    db,
    user,
    t,
    toast,

    runTransaction,
    query,
    collection,
    where,
    getDocs,
    doc,
    increment,
    serverTimestamp,

    setInvoices,
    branchName,
    selectedBranch,

    logAction,
    setCancelling,
  });
}

      setShowConfirm(false);
      setAction("");
      setCancelReason("");
      setCancelReasonType("");
    };
 const {
  previousReturns,
  setPreviousReturns,
  groupedReturns,
  liveReturns,
  exchangeHistory,
  linkedInvoices,
 } = useInvoiceReturns(selectedInvoice);

const handleReverseTransaction = async () => {
  if (!selectedInvoice?.id || !reverseReason.trim() || reversing) return;
  setReversing(true);
  try {
    await reverseSaleRefund({
      invoiceId: selectedInvoice.id,
      reason: reverseReason.trim(),
    });

    const markInvoiceReversed = (invoice) => ({
      ...invoice,
      status: "cancelled",
      transactionReversed: true,
      hasRefund: false,
      refundedQty: 0,
      refundedMl: 0,
      refundedAmount: 0,
      refundedGrossAmount: 0,
      refundedDiscountAmount: 0,
      returnedTotal: 0,
      newTotal: 0,
      payments: (invoice.payments || []).map((payment) => ({
        ...payment,
        refundedAmount: 0,
        refundedGrossAmount: 0,
        refundedDiscountAmount: 0,
        refundedQty: 0,
        refundedMl: 0,
      })),
    });

    setInvoices((previous) => previous.map((invoice) =>
      invoice.id === selectedInvoice.id ? markInvoiceReversed(invoice) : invoice
    ));
    setSelectedInvoice((previous) => previous ? markInvoiceReversed(previous) : previous);
    setPreviousReturns((previous) => previous.map((row) => ({
      ...row,
      status: "reversed",
      isReversed: true,
    })));

    toast.success(t("invoices.reverseSuccess"));
    setShowReverseModal(false);
    setReverseReason("");
  } catch (error) {
    console.error("Transaction reversal failed:", error);
    toast.error(error || t("common.error"));
  } finally {
    setReversing(false);
  }
};
const {
  loading,

  setRefundItems,

  refundMap,
  hasValidRefund,

  handleRefundQty,

  refundPaymentMethod,
  setRefundPaymentMethod,

  executeRefund,
} = useRefund({
  selectedInvoice,

  db,
  user,
  toast,
  t,

  writeBatch,
  collection,
  query,
  where,
  getDocs,
  getDoc,
  doc,
  increment,
  updateDoc,
  serverTimestamp,

  setInvoices,
  setSelectedInvoice,
  setShowRefundPopup,
  setPreviousReturns,

  branchName,
  selectedBranch,

  getKey,
  isFullyRefunded,

  logAction,
});
   const handlePrint = printInvoice;
   const netTotal = Math.max(
  0,
    (selectedInvoice?.total || 0) -
    (selectedInvoice?.refundedAmount || 0)
  );
 
const handleSelectInvoiceRow = async (row) => {
  setDropdownOpen(false);

  // Exchange replacement rows are linked invoice documents. Prefer the live
  // sales snapshot, and fetch by document ID if the listener has not loaded it.
  if (row.rowType === "exchangeReplacement") {
    const linkedInvoice = sales.find((sale) => sale.id === row.id);
    if (linkedInvoice) {
      setSelectedInvoice(linkedInvoice);
      setShowInvoicePopup(true);
      return;
    }

    try {
      const invoiceSnap = await getDoc(doc(db, "sales", row.id));
      if (!invoiceSnap.exists()) {
        toast.error(lang === "ar" ? "فاتورة البديل غير موجودة" : "Replacement invoice not found");
        return;
      }
      setSelectedInvoice({ id: invoiceSnap.id, ...invoiceSnap.data() });
      setShowInvoicePopup(true);
    } catch (error) {
      console.error("Error loading replacement invoice:", error);
      toast.error(lang === "ar" ? "حدث خطأ أثناء تحميل فاتورة البديل" : "Failed to load replacement invoice");
    }
    return;
  }

  // فاتورة بيع عادية
  if (row.rowType !== "return") {
    setSelectedInvoice(row);
    setShowInvoicePopup(true);
    return;
  }

  // البحث عن الفاتورة الأصلية
  const originalInvoice =
    row.originalInvoice ||
    sales.find((sale) => sale.id === row.invoiceDocId);

  if (originalInvoice) {
    setSelectedInvoice(originalInvoice);
    setShowInvoicePopup(true);
    return;
  }

  // جلب الفاتورة من Firestore عند عدم وجودها محليًا
  if (!row.invoiceDocId) {
    toast.error(
      lang === "ar"
        ? "رقم الفاتورة الأصلية غير متاح"
        : "Original invoice reference is missing"
    );
    return;
  }

  try {
    const invoiceSnap = await getDoc(
      doc(db, "sales", row.invoiceDocId)
    );

    if (!invoiceSnap.exists()) {
      toast.error(
        lang === "ar"
          ? "الفاتورة الأصلية غير موجودة"
          : "Original invoice not found"
      );
      return;
    }

    setSelectedInvoice({
      id: invoiceSnap.id,
      ...invoiceSnap.data(),
    });
    setShowInvoicePopup(true);
  } catch (error) {
    console.error("Error loading original invoice:", error);

    toast.error(
      lang === "ar"
        ? "حدث خطأ أثناء تحميل الفاتورة"
        : "Failed to load original invoice"
    );
  }
};
    return (
      <div style={{ padding: isMobile ? 12 : 20 }}>
        
        {/* Invoices Page Header */}
<div
  style={{
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
    direction: "ltr",
    width: "100%",
  }}
>
  {/* Back Button - Far Left */}
  <div
    className="no-print"
    style={{
      flexShrink: 0,
    }}
  >
    <AppButton
      variant="secondary"
      leftIcon={<ArrowRight size={16} />}
      onClick={() => navigate("/sales")}
    >
      {tt("رجوع للمبيعات", "Back to sales")}
    </AppButton>
  </div>

  {/* Page Title - Right */}
  <div
    style={{
      flex: 1,
      minWidth: 200,
      direction: lang === "ar" ? "rtl" : "ltr",
    }}
  >
    <AppPageHeader
      title={t("invoices.title")}
      subtitle={t("invoices.subtitle")}
    />
  </div>
</div>
        {/* Invoice filters are shown first so users can narrow the period and
            records before reviewing the financial summary below. */}
      <InvoiceFilters
  fromDate={fromDate}
  setFromDate={setFromDate}
  toDate={toDate}
  setToDate={setToDate}
  search={search}
  setSearch={setSearch}
  paymentFilter={paymentFilter}
  setPaymentFilter={setPaymentFilter}
  selectedSeller={selectedSeller}
  setSelectedSeller={setSelectedSeller}
  sellers={sellers}
  invoiceStatusFilter={invoiceStatusFilter}
  setInvoiceStatusFilter={setInvoiceStatusFilter}
  showBranchFilter={showBranchFilter}
  branchFilter={branchFilter}
  setBranchFilter={setBranchFilter}
  branches={branches}
  t={t}
  tt={tt}
  lang={lang}
/>

        {/* Financial summary */}
       <InvoiceCards
          totals={totals}
          t={t}
        />

        

        <div
          style={{
            marginTop: 20,
            width: "100%",
            minWidth: 0,
          }}
        >
          <InvoiceTable
            isMobile={isMobile}
            loadingSales={loadingSales || loadingReturns || loadingExchanges}
            paginated={paginated}
            sales={sales}
            exchanges={exchangeRecordsForDisplay}
            selectedInvoice={selectedInvoice}
            setSelectedInvoice={setSelectedInvoice}
            onSelectRow={handleSelectInvoiceRow}
            theme={theme}
            t={t}
            page={page}
            setPage={setPage}
            totalPages={totalPages}
            handleRowHover={handleRowHover}
            handleRowLeave={handleRowLeave}
            formatDate={formatDate}
            isFullyRefunded={isFullyRefunded}
            lang={lang}
            dropdownOpen={dropdownOpen}
            setDropdownOpen={setDropdownOpen}
          />
        </div>

        {/* INVOICE DETAILS POPUP - RESPONSIVE FOR ALL SCREENS */}
        {showInvoicePopup && selectedInvoice && (
          <div
            onClick={() => setShowInvoicePopup(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 900,
              display: "flex",
              alignItems: isMobile ? "stretch" : "center",
              justifyContent: "center",
              padding: isMobile ? 0 : 16,
              background: "color-mix(in srgb, var(--aps-text) 48%, transparent)",
              backdropFilter: "blur(3px)",
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t("invoices.title")}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: isMobile ? "100%" : "min(960px, calc(100vw - 32px))",
                height: isMobile ? "100dvh" : "min(90vh, 900px)",
                maxHeight: isMobile ? "100dvh" : "90vh",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                background: theme.colors.background,
                borderRadius: isMobile ? 0 : 20,
                boxShadow: "0 24px 80px color-mix(in srgb, var(--aps-text) 25%, transparent)",
              }}
            >
              {/* Popup Header */}
              <div
                style={{
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: isMobile ? "12px 16px" : "16px 22px",
                  background: theme.colors.card,
                  borderBottom: `1px solid ${theme.colors.cardSoft}`,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: isMobile ? 16 : 18 }}>
                    {t("invoices.title")}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      color: theme.colors.textSecondary,
                      marginTop: 2,
                    }}
                  >
                    {selectedInvoice.invoiceNumber || selectedInvoice.id}
                  </div>
                </div>

                <AppButton
                  variant="secondary"
                  onClick={() => setShowInvoicePopup(false)}
                  aria-label={lang === "ar" ? "إغلاق" : "Close"}
                  style={{
                    flexShrink: 0,
                    minWidth: 40,
                    width: 40,
                    height: 40,
                    padding: 0,
                  }}
                >
                  <X size={20} />
                </AppButton>
              </div>

              {/* Scrollable Details */}
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: "auto",
                  overflowX: "hidden",
                  padding: isMobile ? 10 : 18,
                  WebkitOverflowScrolling: "touch",
                }}
              >
                <InvoiceDetails
                  selectedInvoice={selectedInvoice}
                  isMobile={isMobile}
                  showDetails={showDetails}
                  setShowDetails={setShowDetails}
                  theme={theme}
                  t={t}
                  lang={lang}
                  setRefundItems={setRefundItems}
                  branchName={branchName}
                  branchNameMap={branchNameMap}
                  dropdownOpen={dropdownOpen}
                  setDropdownOpen={setDropdownOpen}
                  cancelling={cancelling}
                  handlePrint={handlePrint}
                  handleRowHover={handleRowHover}
                  handleRowLeave={handleRowLeave}
                  action={action}
                  setAction={setAction}
                  setShowRefundPopup={setShowRefundPopup}
                  setShowExchangePopup={setShowExchangePopup}
                  canExchange={["owner", "supervisor", "branch_manager", "assistant_manager"].includes(String(user?.role || "").toLowerCase())}
                  canReverse={String(user?.role || "").toLowerCase() === "owner"}
                  setShowReverseModal={setShowReverseModal}
                  setShowConfirm={setShowConfirm}
                  formatDateTime={formatDateTime}
                  formatDate={formatDate}
                  netTotal={netTotal}
                  previousReturns={previousReturns}
                  groupedReturns={groupedReturns}
                  exchangeHistory={exchangeHistory}
                  linkedInvoices={linkedInvoices}
                  getKey={getKey}
                  isFullyRefunded={isFullyRefunded}
                />
              </div>
            </div>
          </div>
        )}
        <RefundModal
  showRefundPopup={showRefundPopup}
  selectedInvoice={selectedInvoice}
  liveReturns={liveReturns}
  getKey={getKey}
  lang={lang}
  t={t}
  theme={theme}
  isMobile={isMobile}
  refundMap={refundMap}
  handleRefundQty={handleRefundQty}
  handlePartialRefund={executeRefund}
  loading={loading}
  hasValidRefund={hasValidRefund}
  setShowRefundPopup={setShowRefundPopup}
  setRefundItems={setRefundItems}
  refundPaymentMethod={refundPaymentMethod}
  setRefundPaymentMethod={setRefundPaymentMethod}
  isFullyRefunded={isFullyRefunded}
/>
        {showExchangePopup && selectedInvoice && (
          <ExchangeModal
            open={showExchangePopup}
            selectedInvoice={selectedInvoice}
            liveReturns={liveReturns}
            exchangeHistory={exchangeHistory}
            lang={lang}
            t={t}
            isMobile={isMobile}
            onClose={() => setShowExchangePopup(false)}
            setInvoices={setInvoices}
            setSelectedInvoice={setSelectedInvoice}
            setPreviousReturns={setPreviousReturns}
          />
        )}
        {/*  CONFIRM MODAL */}
        <CancelModal
          showConfirm={showConfirm}
          setShowConfirm={setShowConfirm}
          cancelReason={cancelReason}
          setCancelReason={setCancelReason}
          cancelReasonType={cancelReasonType}
          setCancelReasonType={setCancelReasonType}
          confirmAction={confirmAction}
          theme={theme}
          t={t}
        />
        <ReverseTransactionModal
          open={showReverseModal}
          invoice={selectedInvoice}
          reason={reverseReason}
          setReason={setReverseReason}
          loading={reversing}
          onClose={() => {
            if (!reversing) {
              setShowReverseModal(false);
              setReverseReason("");
            }
          }}
          onConfirm={handleReverseTransaction}
          theme={theme}
          t={t}
          lang={lang}
        />
      </div>
    );
  }
