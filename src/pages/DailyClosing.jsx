import { formatInteger } from "../utils/numberFormat";
import { getReturnAmount } from "../utils/returnAmount.js";

import { currencyLabel } from "../utils/localeLabels";
import { localizedConfirm } from "../utils/localizedDialogs";
import AsyncActionButton from "../components/ui/AsyncActionButton";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from "react";

import {
  and,
  collection,
  onSnapshot,
  or,
  query,
  Timestamp,
  where
} from "firebase/firestore";

import { httpsCallable } from "firebase/functions";

import {
  BadgeDollarSign,
  Banknote,
  CalendarDays,
  CreditCard,
  RotateCcw,
  Smartphone,
  TrendingUp,
  Wallet,
  Receipt,
  Gift,
  Landmark,
  AlertCircle,
  ArrowLeftRight
} from "lucide-react";

import { db } from "../firebaseDb";
import { functions } from "../firebaseFunctions";

import { useAuth } from "../store/useAuth";

import { useApp } from "../store/useApp";

import { useTranslate } from "../useTranslate";
import useIsMobile from "../hooks/useIsMobile";

import { theme } from "../theme";
import toast from "../utils/localizedToast";
import { useNavigate } from "react-router-dom";
import AppButton from "../components/ui/AppButton";
import { ArrowRight } from "lucide-react";
import { getEffectiveBranchId, ALL_ASSIGNED_BRANCHES } from "../utils/branchAccess";
import { getBranchNames } from "../constants/branches";
import { isInvoiceCancellationRecord, isCancelledInvoice } from "../utils/invoiceCancellation";
import { isActiveFinancialRecord } from "../features/expenses/utils/recordStatus.mjs";
import { getBusinessDateKey, normalizeBusinessDateKey, businessDateKeyToUtcDate, getBusinessDayBounds } from "../utils/businessDay";
import { localizeUnknownValue } from "../utils/displayLabels";
import { getExchangeSettlementAmounts, isExchangeReplacementSale, isExchangeReturnRecord, summarizeSalesKpis } from "../utils/exchangeRecords.js";
// ======================================================
// HELPERS
// ======================================================

const formatMoney = (num, lang = useApp.getState()?.lang || "en") => formatInteger(Number(num || 0), lang);

const getBusinessDate = (date = new Date()) => getBusinessDateKey(date);

const toInputDate = (value = new Date()) =>
  normalizeBusinessDateKey(value) || getBusinessDateKey(value);

const toStoredBusinessDateKey = (inputDate) => {
  if (!inputDate) return "";

  const [year, month, day] = inputDate.split("-");

  return `${Number(year)}-${Number(month)}-${Number(day)}`;
};

// Daily closing only needs records that can belong to the selected Cairo
// business day. Keep the existing in-memory date checks as the final authority
// because older APS records may use either businessDate, saleDate, refundDate,
// or createdAt depending on their age and operation type.
const getSelectedBusinessDateKeys = (selectedDate) => {
  const normalized = normalizeBusinessDateKey(selectedDate);
  if (!normalized) return [];

  return [...new Set([
    normalized,
    toStoredBusinessDateKey(normalized),
  ])];
};

const getSelectedBusinessDayQueryRange = (selectedDate) => {
  const bounds = getBusinessDayBounds(selectedDate);
  if (!bounds) return null;

  // Timestamp ranges use exact Cairo business-day bounds. The wider ISO-string
  // range is only a compatibility catch for legacy date strings; final UI
  // filtering still applies the exact 03:00 Cairo rule.
  const stringMarginMs = 24 * 60 * 60 * 1000;
  return {
    timestampStart: Timestamp.fromDate(bounds.start),
    timestampEnd: Timestamp.fromDate(bounds.end),
    numericStart: bounds.start.getTime(),
    numericEnd: bounds.end.getTime(),
    stringStart: new Date(bounds.start.getTime() - stringMarginMs).toISOString(),
    stringEnd: new Date(bounds.end.getTime() + stringMarginMs).toISOString(),
  };
};

const timestampFieldRange = (field, range) => and(
  where(field, ">=", range.timestampStart),
  where(field, "<", range.timestampEnd)
);

const stringFieldRange = (field, range) => and(
  where(field, ">=", range.stringStart),
  where(field, "<", range.stringEnd)
);

const numericFieldRange = (field, range) => and(
  where(field, ">=", range.numericStart),
  where(field, "<", range.numericEnd)
);

const buildSalesBusinessDayFilter = (selectedDate) => {
  const keys = getSelectedBusinessDateKeys(selectedDate);
  const range = getSelectedBusinessDayQueryRange(selectedDate);
  if (!keys.length || !range) return null;

  // New sales use businessDate. Legacy backdated invoices may instead depend
  // on saleDate, while ordinary legacy invoices may depend on createdAt.
  return or(
    where("businessDate", "in", keys),
    where("saleDate", "in", keys),
    timestampFieldRange("saleDate", range),
    numericFieldRange("saleDate", range),
    stringFieldRange("saleDate", range),
    timestampFieldRange("createdAt", range),
    numericFieldRange("createdAt", range),
    stringFieldRange("createdAt", range),
    where("createdAt", "in", keys)
  );
};

const buildRefundBusinessDayFilter = (selectedDate) => {
  const keys = getSelectedBusinessDateKeys(selectedDate);
  const range = getSelectedBusinessDayQueryRange(selectedDate);
  if (!keys.length || !range) return null;

  // Actual merchandise returns are selected by refundDate. Legacy synthetic
  // invoice-cancellation rows may still match this query but are filtered out
  // before any refund or payment totals are calculated.
  return or(
    where("refundDate", "in", keys),
    timestampFieldRange("refundDate", range),
    numericFieldRange("refundDate", range),
    stringFieldRange("refundDate", range)
  );
};

const buildFinancialBusinessDayFilter = (selectedDate) => {
  const keys = getSelectedBusinessDateKeys(selectedDate);
  const range = getSelectedBusinessDayQueryRange(selectedDate);
  if (!keys.length || !range) return null;

  // Expenses, loans and bonuses use businessDate when present, with
  // createdAt as the legacy fallback.
  return or(
    where("businessDate", "in", keys),
    where("createdAt", "in", keys),
    timestampFieldRange("createdAt", range),
    numericFieldRange("createdAt", range),
    stringFieldRange("createdAt", range)
  );
};

const buildDailyClosingCollectionQuery = (name, dateFilter, branchId, isOwner) => {
  if (!dateFilter) return null;

  const collectionRef = collection(db, name);

  // An OR composite filter cannot sit beside a separate top-level where().
  // Nest the branch equality and the date OR filter under one AND composite.
  // Owner / All Branches has no branch equality, so keep its date filter alone.
  if (isOwner && branchId === "all") {
    return query(collectionRef, dateFilter);
  }

  return query(
    collectionRef,
    and(where("branchId", "==", branchId), dateFilter)
  );
};

const getTimestampDate = (value) => {
  if (!value) return null;

  if (typeof value.toDate === "function") {
    return value.toDate();
  }

  if (typeof value.seconds === "number") {
    return new Date(value.seconds * 1000);
  }

  // A date-only legacy saleDate is a selected business-date key, not UTC midnight.
  const dateKey = normalizeBusinessDateKey(value);
  if (dateKey) return businessDateKeyToUtcDate(dateKey);

  const date = value instanceof Date
    ? value
    : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const isSelectedBusinessDay = (value, selectedDate) => {
  const date = getTimestampDate(value);

  if (!date || !selectedDate) return false;

  const businessDate = getBusinessDate(date);

  return businessDate === selectedDate;
};
// مطابقة تاريخ العملية مع دعم السجلات القديمة
const matchesSelectedBusinessDate = (record, selectedDate) => {
  if (!record || !selectedDate) return false;

  // السجلات الجديدة تعتمد على تاريخ العملية
  if (
    typeof record.businessDate === "string" &&
    record.businessDate.trim()
  ) {
    return normalizeBusinessDateKey(record.businessDate) === normalizeBusinessDateKey(selectedDate);
  }

  // السجلات القديمة تعتمد على createdAt
  return isSelectedBusinessDay(
    record.createdAt,
    selectedDate
  );
};


const isSaleOnSelectedDate = (sale, selectedDate) => {
  // أولاً: الاعتماد على تاريخ العمل الجديد
  if (
    typeof sale.businessDate === "string" &&
    sale.businessDate.trim()
  ) {
    return normalizeBusinessDateKey(sale.businessDate) === normalizeBusinessDateKey(selectedDate);
  }

  // توافق مع الفواتير القديمة
  const saleDate = getTimestampDate(sale.saleDate);
  const createdAt = getTimestampDate(sale.createdAt);

  if (saleDate && createdAt) {
    const difference = Math.abs(
      saleDate.getTime() - createdAt.getTime()
    );

    // لو تاريخ البيع مختلف عن وقت التسجيل،
    // فغالباً ده تاريخ اختاره الـ Owner يدوياً
    if (difference > 60 * 1000) {
      return toInputDate(saleDate) === selectedDate;
    }
  }

  // الفواتير العادية القديمة
  return isSelectedBusinessDay(
    saleDate || sale.createdAt,
    selectedDate
  );
};

const formatDate = (
  timestamp,
  lang
) => {

  if (!timestamp?.seconds)
    return "-";

  const date =
    new Date(
      timestamp.seconds * 1000
    );

  return date.toLocaleDateString(

    lang === "ar"
      ? "ar-EG"
      : "en-GB",

    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Africa/Cairo"
    }

  ) +

  " - " +

  date.toLocaleTimeString(

    lang === "ar"
      ? "ar-EG"
      : "en-US",

    {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Cairo"
    }

  );

};

const cardStyle = {
  background:
    theme.colors.card,

  border:
    `1px solid ${theme.colors.border}`,

  borderRadius: 24,

  boxShadow:
    "0 10px 30px color-mix(in srgb, var(--aps-text) 5%, transparent)"
};

// ======================================================
// PAGE
// ======================================================

export default function DailyClosing() {
  const navigate = useNavigate();

  const { user } = useAuth();

  const {
    selectedBranch
  } = useApp();

const {
  lang,
  t,
  tt
} = useTranslate();
const langRef = useRef(lang);
langRef.current = lang;
const isMobile = useIsMobile();

  const [branchNames, setBranchNames] = useState({});
  const [dailyCollectionsStatus, setDailyCollectionsStatus] = useState({
    sales: "loading",
    refunds: "loading",
    expenses: "loading",
    loans: "loading",
    bonuses: "loading",
  });

  const dailyCollectionsLoading = Object.values(dailyCollectionsStatus)
    .some((status) => status === "loading");
  const dailyCollectionsError = Object.values(dailyCollectionsStatus)
    .some((status) => status === "error");
  const dailyCollectionsReady = Object.values(dailyCollectionsStatus)
    .every((status) => status === "ready");

  useEffect(() => {
    let active = true;
    getBranchNames(user)
      .then((names) => { if (active) setBranchNames(names || {}); })
      .catch((error) => console.error("Daily closing: failed to load branch names", error));
    return () => { active = false; };
  }, [user]);

  const [sales, setSales] =
    useState([]);

  const [refunds, setRefunds] =
    useState([]);

  const [expenses, setExpenses] =
    useState([]);

  const [loans, setLoans] =
    useState([]);

  const [bonuses, setBonuses] =
    useState([]);

  const [branchDailyTargets, setBranchDailyTargets] =
    useState([]);
  const [branchDailyTargetsLoading, setBranchDailyTargetsLoading] =
    useState(true);
  const [branchDailyTargetsError, setBranchDailyTargetsError] =
    useState(null);

  const [actualCash, setActualCash] =
  useState("");
  const [actualVisa, setActualVisa] = useState("");

const [actualInstapay, setActualInstapay] = useState("");

const [closingNotes, setClosingNotes] =
useState("");

const [saving, setSaving] =
useState(false);
const [
  alreadyClosed,
  setAlreadyClosed
] = useState(false);
const [closingStatusLoaded, setClosingStatusLoaded] = useState(false);
const [wasReopened, setWasReopened] = useState(false);
const [reopening, setReopening] = useState(false);

  const isOwner =
    user?.role === "owner";

  const branchToUse = getEffectiveBranchId(user, selectedBranch);

  useLayoutEffect(() => {
    setSales([]);
    setRefunds([]);
    setExpenses([]);
    setLoans([]);
    setBonuses([]);
    setBranchDailyTargets([]);
    setBranchDailyTargetsLoading(true);
    setBranchDailyTargetsError(null);
    setAlreadyClosed(false);
    setWasReopened(false);
    setClosingStatusLoaded(false);
    setActualCash("");
    setActualVisa("");
    setActualInstapay("");
    setClosingNotes("");
  }, [branchToUse, user?.uid, isOwner]);

  // ======================================================
  // FETCH BRANCHES
  // ======================================================
  const [selectedBusinessDate, setSelectedBusinessDate] = useState(
  () => toInputDate(getBusinessDate())
);

const dailyDataQueryKey = `${user?.uid || ""}|${user?.role || ""}|${branchToUse || ""}|${selectedBusinessDate || ""}`;
const dailyDataQueryKeyRef = useRef(dailyDataQueryKey);
dailyDataQueryKeyRef.current = dailyDataQueryKey;

// A date/branch change must invalidate the previous day's data before paint.
// Otherwise the UI could briefly calculate or save the previous date's totals
// against the newly selected business date.
useLayoutEffect(() => {
  const canLoadSelectedDay = Boolean(
    branchToUse &&
    branchToUse !== ALL_ASSIGNED_BRANCHES &&
    selectedBusinessDate &&
    (isOwner || branchToUse !== "all")
  );
  const nextStatus = canLoadSelectedDay ? "loading" : "idle";

  setSales([]);
  setRefunds([]);
  setExpenses([]);
  setLoans([]);
  setBonuses([]);
  setBranchDailyTargets([]);
  setBranchDailyTargetsLoading(canLoadSelectedDay);
  setBranchDailyTargetsError(null);
  setClosingStatusLoaded(false);
  setAlreadyClosed(false);
  setWasReopened(false);
  setDailyCollectionsStatus({
    sales: nextStatus,
    refunds: nextStatus,
    expenses: nextStatus,
    loans: nextStatus,
    bonuses: nextStatus,
  });
}, [branchToUse, isOwner, selectedBusinessDate, user?.role, user?.uid, dailyDataQueryKey]);

useEffect(() => {
  if (!branchToUse || branchToUse === "all" || branchToUse === ALL_ASSIGNED_BRANCHES || !selectedBusinessDate) {
    setClosingStatusLoaded(false);
    setAlreadyClosed(false);
    setWasReopened(false);
    return;
  }

  // Lock inputs until Firestore confirms the closing status.
  setClosingStatusLoaded(false);

  const businessDate = toStoredBusinessDateKey(selectedBusinessDate);

  const q = query(
    collection(db, "dailyClosings"),
    where("branchId", "==", branchToUse),
    where("businessDate", "==", businessDate)
  );
  const activeQueryKey = dailyDataQueryKey;

  const unsub = onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      // Ignore callbacks from an older branch/date and do not unlock from cache.
      if (dailyDataQueryKeyRef.current !== activeQueryKey || snap.metadata.fromCache) return;

      const activeClosings = snap.docs.filter(
        (doc) => doc.data()?.status !== "reopened"
      );

      setAlreadyClosed(activeClosings.length > 0);

      setWasReopened(
        snap.docs.some((doc) => doc.data()?.status === "reopened")
      );

      // Restore saved values if the day is closed.
      if (activeClosings.length > 0) {
        const savedClosing = activeClosings[0].data();

        setActualCash(String(savedClosing.actualCash ?? ""));
        setActualVisa(String(savedClosing.actualVisa ?? ""));
        setActualInstapay(String(savedClosing.actualInstapay ?? ""));
        setClosingNotes(savedClosing.notes || "");
      } else {
        // Clear values when the day is reopened.
        setActualCash("");
        setActualVisa("");
        setActualInstapay("");
        setClosingNotes("");
      }

      // Firestore confirmed the closing status.
      setClosingStatusLoaded(true);
    },
    (error) => {
      if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
      console.error("Daily closing status error:", error);

      // Keep inputs locked if status cannot be verified.
      setClosingStatusLoaded(false);

      toast.error(
        langRef.current === "ar"
          ? "تعذر التحقق من حالة التقفيل"
          : "Could not check closing status"
      );
    }
  );

  return () => unsub();
}, [branchToUse, isOwner, selectedBusinessDate, user?.role, user?.uid, dailyDataQueryKey]);


  // ======================================================
  // SALES
  // ======================================================

  useEffect(() => {
    if (!branchToUse || branchToUse === ALL_ASSIGNED_BRANCHES || !selectedBusinessDate || (!isOwner && branchToUse === "all")) {
      return undefined;
    }

    const activeQueryKey = dailyDataQueryKey;
    const q = buildDailyClosingCollectionQuery(
      "sales",
      buildSalesBusinessDayFilter(selectedBusinessDate),
      branchToUse,
      isOwner
    );
    if (!q) {
      setSales([]);
      setDailyCollectionsStatus((current) => ({ ...current, sales: "error" }));
      return undefined;
    }

    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        // Wait for the server snapshot; a cache-only result may be incomplete.
        if (snap.metadata.fromCache) return;
        setSales(snap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })));
        setDailyCollectionsStatus((current) => ({ ...current, sales: "ready" }));
      },
      (error) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        console.error("Daily closing sales snapshot error:", error);
        setSales([]);
        setDailyCollectionsStatus((current) => ({ ...current, sales: "error" }));
      }
    );

    return () => unsub();
  }, [branchToUse, isOwner, user?.role, user?.uid, selectedBusinessDate, dailyDataQueryKey]);

  // ======================================================
  // RETURNS
  // ======================================================

  useEffect(() => {
    if (!branchToUse || branchToUse === ALL_ASSIGNED_BRANCHES || !selectedBusinessDate || (!isOwner && branchToUse === "all")) {
      return undefined;
    }

    const activeQueryKey = dailyDataQueryKey;
    const q = buildDailyClosingCollectionQuery(
      "returns",
      buildRefundBusinessDayFilter(selectedBusinessDate),
      branchToUse,
      isOwner
    );
    if (!q) {
      setRefunds([]);
      setDailyCollectionsStatus((current) => ({ ...current, refunds: "error" }));
      return undefined;
    }

    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        if (snap.metadata.fromCache) return;
        setRefunds(snap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })));
        setDailyCollectionsStatus((current) => ({ ...current, refunds: "ready" }));
      },
      (error) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        console.error("Daily closing returns snapshot error:", error);
        setRefunds([]);
        setDailyCollectionsStatus((current) => ({ ...current, refunds: "error" }));
      }
    );

    return () => unsub();
  }, [branchToUse, isOwner, user?.role, user?.uid, selectedBusinessDate, dailyDataQueryKey]);

  // ======================================================
  // EXPENSES
  // ======================================================

  useEffect(() => {
    if (!branchToUse || branchToUse === ALL_ASSIGNED_BRANCHES || !selectedBusinessDate || (!isOwner && branchToUse === "all")) {
      return undefined;
    }

    const activeQueryKey = dailyDataQueryKey;
    const q = buildDailyClosingCollectionQuery(
      "expenses",
      buildFinancialBusinessDayFilter(selectedBusinessDate),
      branchToUse,
      isOwner
    );
    if (!q) {
      setExpenses([]);
      setDailyCollectionsStatus((current) => ({ ...current, expenses: "error" }));
      return undefined;
    }

    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        if (snap.metadata.fromCache) return;
        setExpenses(snap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })));
        setDailyCollectionsStatus((current) => ({ ...current, expenses: "ready" }));
      },
      (error) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        console.error("Daily closing expenses snapshot error:", error);
        setExpenses([]);
        setDailyCollectionsStatus((current) => ({ ...current, expenses: "error" }));
      }
    );

    return () => unsub();
  }, [branchToUse, isOwner, user?.role, user?.uid, selectedBusinessDate, dailyDataQueryKey]);

  // ======================================================
  // LOANS
  // ======================================================

  useEffect(() => {
    if (!branchToUse || branchToUse === ALL_ASSIGNED_BRANCHES || !selectedBusinessDate || (!isOwner && branchToUse === "all")) {
      return undefined;
    }

    const activeQueryKey = dailyDataQueryKey;
    const q = buildDailyClosingCollectionQuery(
      "loans",
      buildFinancialBusinessDayFilter(selectedBusinessDate),
      branchToUse,
      isOwner
    );
    if (!q) {
      setLoans([]);
      setDailyCollectionsStatus((current) => ({ ...current, loans: "error" }));
      return undefined;
    }

    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        if (snap.metadata.fromCache) return;
        setLoans(snap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })));
        setDailyCollectionsStatus((current) => ({ ...current, loans: "ready" }));
      },
      (error) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        console.error("Daily closing loans snapshot error:", error);
        setLoans([]);
        setDailyCollectionsStatus((current) => ({ ...current, loans: "error" }));
      }
    );

    return () => unsub();
  }, [branchToUse, isOwner, user?.role, user?.uid, selectedBusinessDate, dailyDataQueryKey]);

  // ======================================================
  // BONUSES
  // ======================================================

  useEffect(() => {
    if (!branchToUse || branchToUse === ALL_ASSIGNED_BRANCHES || !selectedBusinessDate || (!isOwner && branchToUse === "all")) {
      return undefined;
    }

    const activeQueryKey = dailyDataQueryKey;
    const q = buildDailyClosingCollectionQuery(
      "bonuses",
      buildFinancialBusinessDayFilter(selectedBusinessDate),
      branchToUse,
      isOwner
    );
    if (!q) {
      setBonuses([]);
      setDailyCollectionsStatus((current) => ({ ...current, bonuses: "error" }));
      return undefined;
    }

    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        if (snap.metadata.fromCache) return;
        setBonuses(snap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })));
        setDailyCollectionsStatus((current) => ({ ...current, bonuses: "ready" }));
      },
      (error) => {
        if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
        console.error("Daily closing bonuses snapshot error:", error);
        setBonuses([]);
        setDailyCollectionsStatus((current) => ({ ...current, bonuses: "error" }));
      }
    );

    return () => unsub();
  }, [branchToUse, isOwner, user?.role, user?.uid, selectedBusinessDate, dailyDataQueryKey]);

  // ======================================================
  // BRANCH SHIFT BONUS (stored in the legacy branchDailyTargets collection)
  // ======================================================
  useEffect(() => {
    setBranchDailyTargets([]);
    setBranchDailyTargetsError(null);

    if (!branchToUse || branchToUse === ALL_ASSIGNED_BRANCHES || !selectedBusinessDate || (!isOwner && branchToUse === "all")) {
      setBranchDailyTargetsLoading(false);
      return undefined;
    }

    setBranchDailyTargetsLoading(true);
    const activeQueryKey = dailyDataQueryKey;
    const targetQuery = buildDailyClosingCollectionQuery(
      "branchDailyTargets",
      buildFinancialBusinessDayFilter(selectedBusinessDate),
      branchToUse,
      isOwner
    );

    if (!targetQuery) {
      setBranchDailyTargetsError(new Error("Could not build the branch daily bonus query."));
      setBranchDailyTargetsLoading(false);
      return undefined;
    }

    const unsubscribe = onSnapshot(targetQuery, { includeMetadataChanges: true }, (snapshot) => {
      if (dailyDataQueryKeyRef.current !== activeQueryKey || snapshot.metadata.fromCache) return;
      setBranchDailyTargets(snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      })));
      setBranchDailyTargetsLoading(false);
    }, (error) => {
      if (dailyDataQueryKeyRef.current !== activeQueryKey) return;
      console.error("Daily closing branch bonus snapshot error:", error);
      setBranchDailyTargets([]);
      setBranchDailyTargetsError(error);
      setBranchDailyTargetsLoading(false);
    });

    return () => unsubscribe();
  }, [branchToUse, isOwner, user?.role, user?.uid, selectedBusinessDate, dailyDataQueryKey]);

// Cancelled invoices are correction records, not sales. Remove each one
// from its original business date regardless of its audit timestamp.
const todaySales = useMemo(() => {
  return sales.filter((sale) =>
    isSaleOnSelectedDate(sale, selectedBusinessDate) &&
    !isCancelledInvoice(sale)
  );
}, [sales, selectedBusinessDate]);

// Only real merchandise returns affect refund and payment reconciliation.
// Legacy synthetic invoice-cancellation rows are excluded entirely.
const todayRefunds = useMemo(() => {
  return refunds.filter((item) =>
    item.status !== "reversed" && item.isReversed !== true &&
    !isInvoiceCancellationRecord(item) &&
    !isExchangeReturnRecord(item) &&
    isSelectedBusinessDay(item.refundDate, selectedBusinessDate)
  );
}, [refunds, selectedBusinessDate]);

const todayExpenses = useMemo(() => {
  return expenses.filter((item) =>
    isActiveFinancialRecord(item) &&
    matchesSelectedBusinessDate(
      item,
      selectedBusinessDate
    )
  );
}, [expenses, selectedBusinessDate]);

const todayLoans = useMemo(() => {
  return loans.filter((item) =>
    isActiveFinancialRecord(item) &&
    matchesSelectedBusinessDate(
      item,
      selectedBusinessDate
    )
  );
}, [loans, selectedBusinessDate]);

const todayBonuses = useMemo(() => {
  return bonuses.filter((item) =>
    isActiveFinancialRecord(item) &&
    matchesSelectedBusinessDate(
      item,
      selectedBusinessDate
    )
  );
}, [bonuses, selectedBusinessDate]);

const todayBranchDailyTargets = useMemo(() => {
  return branchDailyTargets.filter((item) =>
    isActiveFinancialRecord(item) &&
    matchesSelectedBusinessDate(item, selectedBusinessDate)
  );
}, [branchDailyTargets, selectedBusinessDate]);


  // ======================================================
  // ANALYTICS
  // ======================================================


const analytics = useMemo(() => {
  const salesKpis = summarizeSalesKpis(todaySales);
  const totalSales = salesKpis.totalSales;
  const invoices = salesKpis.invoices;
  const exchangeCount = salesKpis.exchangeCount;

  let cashSales = 0;
  let visaSales = 0;
  let instapaySales = 0;
  const totalExchangeDifference = salesKpis.exchangeDifference;

  let totalRefunds = 0;
  let refundCash = 0;
  let refundVisa = 0;
  let refundInstapay = 0;

  // =================================
  // SALES
  // =================================

  todaySales.forEach((sale) => {
    const total = Number(sale.total || 0);

    if (isExchangeReplacementSale(sale)) {
      const settlement = getExchangeSettlementAmounts(sale);
      cashSales += settlement.cashInByMethod.cash - settlement.cashOutByMethod.cash;
      visaSales += settlement.cashInByMethod.visa - settlement.cashOutByMethod.visa;
      instapaySales += settlement.cashInByMethod.instapay - settlement.cashOutByMethod.instapay;
      return;
    }

    // الفواتير الجديدة: payments
    // الفواتير القديمة: paymentMethod
    const payments =
      Array.isArray(sale.payments) &&
      sale.payments.length > 0
        ? sale.payments
        : [
            {
              method: sale.paymentMethod || "cash",
              amount: total,
            },
          ];

    payments.forEach((payment) => {
      const method = String(
        payment.method || ""
      ).toLowerCase();

      const amount = Number(payment.amount || 0);

      switch (method) {
        case "cash":
          cashSales += amount;
          break;

        case "visa":
          visaSales += amount;
          break;

        case "instapay":
          instapaySales += amount;
          break;

        default:
          break;
      }
    });
  });

  // =================================
  // REFUNDS
  // =================================

  todayRefunds.forEach((item) => {
    const amount = getReturnAmount(item);

    totalRefunds += amount;

    const method = String(
      item.refundPaymentMethod || "cash"
    ).toLowerCase();

    switch (method) {
      case "cash":
        refundCash += amount;
        break;

      case "visa":
        refundVisa += amount;
        break;

      case "instapay":
        refundInstapay += amount;
        break;

      default:
        break;
    }
  });

  // =================================
  // EXPENSES / LOANS / BONUSES
  // =================================

  const totalExpenses = todayExpenses.reduce(
    (acc, item) =>
      acc + Number(item.amount || 0),
    0
  );

  const totalLoans = todayLoans.reduce(
    (acc, item) =>
      acc + Number(item.amount || 0),
    0
  );

  const totalBonuses = todayBonuses.reduce(
    (acc, item) =>
      acc + Number(item.amount || 0),
    0
  );

  const totalBranchDailyTargets = todayBranchDailyTargets.reduce(
    (acc, item) => acc + Number(item.amount || 0),
    0
  );

  // =================================
  // EXPECTED BALANCES
  // =================================

  const expectedCash =
    cashSales -
    refundCash -
    totalExpenses -
    totalLoans -
    totalBonuses -
    totalBranchDailyTargets;

  const expectedVisa =
    visaSales - refundVisa;

  const expectedInstapay =
    instapaySales - refundInstapay;

  return {
    totalSales,

    cashSales,
    visaSales,
    instapaySales,

    totalRefunds,
    exchangeDifference: Math.round((totalExchangeDifference + Number.EPSILON) * 100) / 100,
    exchangeCount,
    refundCash,
    refundVisa,
    refundInstapay,

    totalExpenses,
    totalLoans,
    totalBonuses,
    totalBranchDailyTargets,

    invoices,

    expectedCash,
    expectedVisa,
    expectedInstapay,
  };

}, [
  todaySales,
  todayRefunds,
  todayExpenses,
  todayLoans,
  todayBonuses,
  todayBranchDailyTargets
]);

const cashDifference =

  Number(actualCash || 0)

  - analytics.expectedCash;

const visaDifference =
  Number(actualVisa || 0) -
  analytics.expectedVisa;

const instapayDifference =
  Number(actualInstapay || 0) -
  analytics.expectedInstapay;
const visaDifferenceStatus =
  visaDifference === 0
    ? "matched"
    : visaDifference > 0
    ? "over"
    : "short";

const instapayDifferenceStatus =
  instapayDifference === 0
    ? "matched"
    : instapayDifference > 0
    ? "over"
    : "short";



const differenceStatus =

  cashDifference === 0
    ? "matched"
    : cashDifference > 0
    ? "over"
    : "short";
const allPaymentsMatched =
  cashDifference === 0 &&
  visaDifference === 0 &&
  instapayDifference === 0;
  // ======================================================
  // BRANCH NAME
  // ======================================================

  const branchName =
    branchToUse === "all"
      ? t("topbar.allBranches")
      : localizeUnknownValue(branchNames[branchToUse]?.name || user?.branchName || "-", t);

  // ======================================================
  // LOADING
  // ======================================================
const handleReopenClosing = async () => {
  if (!isOwner) {
    toast.error(
      lang === "ar"
        ? "إعادة فتح اليومية متاحة للـ Owner فقط"
        : "Only the owner can reopen a daily closing"
    );
    return;
  }

  if (!branchToUse || branchToUse === "all" || branchToUse === ALL_ASSIGNED_BRANCHES || !selectedBusinessDate) {
    toast.error(
      lang === "ar"
        ? "اختر فرعًا وتاريخ اليومية أولاً"
        : "Select a branch and business date first"
    );
    return;
  }

  const confirmed = localizedConfirm(
    lang === "ar"
      ? `هل أنت متأكد من إعادة فتح يومية ${selectedBusinessDate}؟ ستصبح العمليات الخاصة بهذا اليوم قابلة للتعديل مرة أخرى.`
      : `Reopen the daily closing for ${selectedBusinessDate}? Transactions for this day will become editable again.`
  );

  if (!confirmed) return;

  try {
    setReopening(true);

    const reopenDailyClosing = httpsCallable(
      functions,
      "reopenDailyClosing"
    );

    await reopenDailyClosing({
      branchId: branchToUse,
      businessDate: selectedBusinessDate,
    });

    toast.success(
      lang === "ar"
        ? "تمت إعادة فتح اليومية بنجاح. يمكنك الآن تعديل العمليات."
        : "Daily closing reopened. You can now edit its transactions."
    );
  } catch (error) {
    console.error("Reopen Daily Closing Error:", error);
    toast.error(
      error ||
        (lang === "ar"
          ? "تعذر إعادة فتح اليومية"
          : "Failed to reopen daily closing")
    );
  } finally {
    setReopening(false);
  }
};

const handleSaveClosing = async () => {
  if (!selectedBusinessDate) {
  toast.error(
    lang === "ar"
      ? "يرجى اختيار تاريخ اليومية"
      : "Please select a business date"
  );
  return;
}

if (
  Number(actualCash) < 0 ||
  Number(actualVisa || 0) < 0 ||
  Number(actualInstapay || 0) < 0
) {
  toast.error(
    lang === "ar"
      ? "المبالغ لا يمكن أن تكون سالبة"
      : "Amounts cannot be negative"
  );
  return;
}
  if (branchToUse === "all") {
    toast.error(
  lang === "ar"
    ? "لا يمكن تقفيل اليومية لكل الفروع. يرجى اختيار فرع أولاً."
    : "Daily closing cannot be performed for all branches. Please select a branch first."
);
    return;
  }
  if (!branchToUse || branchToUse === ALL_ASSIGNED_BRANCHES) {
    toast.error(
      lang === "ar"
        ? "يرجى اختيار فرع محدد قبل تنفيذ الإقفال"
        : "Select one specific branch before closing"
    );
    return;
  }


  if (alreadyClosed) {

    toast.error(
  lang === "ar"
    ? t("dailyClosing.alreadyClosed")
    : "Daily already closed"
);

    return;
  }

  if (
    !dailyCollectionsReady ||
    dailyCollectionsLoading ||
    dailyCollectionsError ||
    branchDailyTargetsLoading ||
    branchDailyTargetsError
  ) {
    const hasLoadError = dailyCollectionsError || branchDailyTargetsError;
    toast.error(
      hasLoadError
        ? (lang === "ar"
            ? "تعذر تحميل كل بيانات اليومية من الخادم. لا يمكن حفظ التقفيل."
            : "Could not load all daily closing data from the server. Saving is blocked.")
        : (lang === "ar"
            ? "بيانات اليومية ما زالت قيد التحميل. انتظر حتى يكتمل التحميل."
            : "Daily closing data is still loading. Wait until all records are ready.")
    );
    return;
  }

    try {

      setSaving(true);

      const createDailyClosing = httpsCallable(
        functions,
        "createDailyClosing"
      );

      await createDailyClosing({
        branchId: branchToUse,
        businessDate: selectedBusinessDate,
        expectedCash: analytics.expectedCash,
        actualCash: Number(actualCash || 0),
        expectedVisa: analytics.expectedVisa,
        actualVisa: Number(actualVisa || 0),
        visaDifference,
        visaDifferenceStatus,
        expectedInstapay: analytics.expectedInstapay,
        actualInstapay: Number(actualInstapay || 0),
        instapayDifference,
        instapayDifferenceStatus,
        difference: cashDifference,
        differenceStatus,
        allPaymentsMatched,
        totalSales: analytics.totalSales,
        cashSales: analytics.cashSales,
        visaSales: analytics.visaSales,
        instapaySales: analytics.instapaySales,
        refunds: analytics.totalRefunds,
        expenses: analytics.totalExpenses,
        loans: analytics.totalLoans,
        bonuses: analytics.totalBonuses,
        branchDailyTargets: analytics.totalBranchDailyTargets,
        invoices: analytics.invoices,
        exchangeCount: analytics.exchangeCount,
        notes: closingNotes,
      });

      toast.success(
  lang === "ar"
    ? "تم حفظ التقفيل اليومي بنجاح"
    : "Daily closing saved successfully"
);



    }

    catch (err) {

      console.error("Daily Closing Error:", err);

      toast.error(
  lang === "ar"
    ? "حدث خطأ أثناء حفظ اليومية"
    : "Failed to save daily closing"
);

    }

    finally {

      setSaving(false);

    }

  };
  if (dailyCollectionsError || branchDailyTargetsError) {
    return (
      <div
        dir={lang === "ar" ? "rtl" : "ltr"}
        role="alert"
        style={{
          padding: 20,
          borderRadius: 14,
          border: "1px solid var(--aps-danger)",
          background: "var(--aps-danger-soft)",
          color: "var(--aps-danger)",
          lineHeight: 1.8,
        }}
      >
        <strong>
          {lang === "ar"
            ? "تعذر تحميل بيانات التقفيل اليومية بالكامل"
            : "Daily closing data could not be fully loaded"}
        </strong>
        <div>
          {lang === "ar"
            ? "تم إيقاف عرض التقفيل والحفظ لحماية الأرقام المحاسبية. راجع الاتصال والصلاحيات والفهارس، ثم حدّث الصفحة."
            : "Closing totals and saving are blocked to protect accounting accuracy. Check connectivity, permissions and Firestore indexes, then refresh the page."}
        </div>
      </div>
    );
  }

  if (dailyCollectionsLoading || branchDailyTargetsLoading) {

    return (

      <div
        style={{
          display: "grid",
          gridTemplateColumns:

            isMobile

              ? "1fr"

              : "repeat(auto-fit,minmax(260px,1fr))",
          gap: 20
        }}
      >

        <div
          role="status"
          style={{
            gridColumn: "1 / -1",
            padding: "8px 12px",
            textAlign: "center",
            color: "var(--aps-text-secondary)",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          {lang === "ar"
            ? "جارٍ تحميل بيانات اليومية والتأكد من مزامنتها مع الخادم..."
            : "Loading daily records and confirming server synchronization..."}
        </div>

        {Array.from({
          length: 8
        }).map((_, i) => (

          <div
            key={i}
            style={{
              height: 160,
              borderRadius: 24,
              background:
                "var(--aps-bg)"
            }}
          />

        ))}

      </div>

    );

  }

  // ======================================================
  // UI
  // ======================================================

  return (

    <div
      dir={
        lang === "ar"
          ? "rtl"
          : "ltr"
      }

      style={{
        paddingBottom: 40
      }}
    >

      {branchToUse === ALL_ASSIGNED_BRANCHES && (
        <div role="status" style={{ marginBottom: 16, padding: 14, borderRadius: 10, background: "var(--aps-brand-100)", color: "var(--aps-brand-700)" }}>
          {t("topbar.selectBranchForOperation")}
        </div>
      )}

      {branchDailyTargetsError && (
        <div role="alert" style={{ marginBottom: 16, padding: 14, borderRadius: 10, background: "var(--aps-danger-soft)", color: "var(--aps-danger)" }}>
          {lang === "ar"
            ? "تعذر تحميل حافز الفرع اليومي. راجع الاتصال والصلاحيات قبل حفظ التقفيل."
            : "Could not load branch daily incentive records. Check connectivity and permissions before saving the closing."}
        </div>
      )}

      {/* ====================================================== */}
      {/* HEADER */}
      {/* ====================================================== */}


<div
  style={{
    display: "grid",
    gridTemplateColumns: isMobile
      ? "1fr"
      : "minmax(0, 1fr) auto minmax(0, 1fr)",
    alignItems: "center",
    gap: 16,
    marginBottom: 24,
  }}
>
  {/* Page Title - Right */}
  <div
    style={{
      gridColumn: "1",
      justifySelf: "start",
      textAlign: lang === "ar" ? "right" : "left",
    }}
  >
    <h1
      style={{
        margin: 0,
        fontSize: isMobile ? 26 : 36,
        fontWeight: 800,
        color: theme.colors.text,
      }}
    >
      {t("dailyClosing.title")}
    </h1>

    <div
      style={{
        marginTop: 7,
        color: theme.colors.textSecondary,
        fontSize: 14,
      }}
    >
      {branchName}
    </div>
  </div>

  {/* Centered Business Date */}
  <div
    style={{
      gridColumn: isMobile ? "1" : "2",
      justifySelf: "center",
      width: isMobile ? "100%" : 245,
      boxSizing: "border-box",
      padding: "12px 16px",
      borderRadius: 18,
      background:
        "linear-gradient(135deg, var(--aps-surface) 0%, var(--aps-surface) 100%)",
      border: "1px solid var(--aps-brand-100)",
      boxShadow: "0 8px 24px color-mix(in srgb, var(--aps-brand-600) 8%, transparent)",
    }}
  >
    <label
      style={{
        display: "block",
        fontSize: 12,
        fontWeight: 700,
        color: "var(--aps-brand-600)",
        marginBottom: 5,
      }}
    >
      {lang === "ar" ? "تاريخ اليومية" : "Business Date"}
    </label>

    <input
      type="date"
      value={selectedBusinessDate}
      max={toInputDate(getBusinessDate())}
      onChange={(e) => {
  setClosingStatusLoaded(false);
  setAlreadyClosed(false);
  setWasReopened(false);

  setSelectedBusinessDate(e.target.value);
  setActualCash("");
  setActualVisa("");
  setActualInstapay("");
  setClosingNotes("");
}}
      style={{
        width: "100%",
        boxSizing: "border-box",
        border: "1px solid var(--aps-surface-soft)",
        borderRadius: 10,
        padding: "9px 10px",
        background: "var(--aps-surface)",
        color: theme.colors.text,
        fontSize: 14,
        fontWeight: 700,
        outline: "none",
        cursor: "pointer",
      }}
    />

    <div
      style={{
        marginTop: 5,
        fontSize: 10,
        color: theme.colors.textSecondary,
      }}
    >
      {lang === "ar"
        ? "حدد اليوم المراد مراجعته"
        : "Select the day to review"}
    </div>
  </div>

  {/* Back Button - Left */}
  <div
    style={{
      gridColumn: isMobile ? "1" : "3",
      justifySelf: isMobile ? "stretch" : "end",
    }}
  >
    <AppButton
      block={isMobile}
      variant="secondary"
      leftIcon={<ArrowRight size={16} />}
      onClick={() => navigate("/sales")}
    >
      {lang === "ar" ? "رجوع للمبيعات" : "Back to Sales"}
    </AppButton>
  </div>
</div>


      {/* ====================================================== */}
      {/* SUMMARY */}
      {/* ====================================================== */}

      <div
        style={{
          display: "grid",

          gridTemplateColumns: isMobile
          ? "repeat(2, minmax(0, 1fr))"
          : "repeat(5, minmax(0, 1fr))",

          gap: 18,

          marginBottom: 28
        }}
      >

        <StatCard
          title={t("dailyClosing.totalSales")}
          value={
            analytics.totalSales
          }
          icon={
            <TrendingUp
              size={22}
            />
          }
          color="var(--aps-brand-600)"
        />

        <StatCard
          title={t("dailyClosing.invoices")}
          value={
            analytics.invoices
          }
          icon={
            <Receipt
              size={22}
            />
          }
          color="var(--aps-brand-500)"
          isMoney={false}
        />

        <StatCard
          title={t("dailyClosing.exchangeCount")}
          value={analytics.exchangeCount}
          icon={<ArrowLeftRight size={22} />}
          color="var(--aps-brand-600)"
          isMoney={false}
        />

        <StatCard
          title={t("dailyClosing.cash")}
          value={
            analytics.cashSales
          }
          icon={
            <Banknote
              size={22}
            />
          }
          color="var(--aps-success)"
        />

        <StatCard
          title={t("dailyClosing.visa")}
          value={
            analytics.visaSales
          }
          icon={
            <CreditCard
              size={22}
            />
          }
          color="var(--aps-brand-600)"
        />

        <StatCard
          title={t("dailyClosing.instapay")}
          value={
            analytics.instapaySales
          }
          icon={
            <Smartphone
              size={22}
            />
          }
          color="var(--aps-brand-800)"
        />

        <StatCard
          title={t("dailyClosing.refunds")}
          value={
            analytics.totalRefunds
          }
          icon={
            <RotateCcw
              size={22}
            />
          }
          color="var(--aps-danger)"
        />

        <StatCard
          title={t("dailyClosing.exchangeDifference")}
          value={analytics.exchangeDifference}
          icon={<ArrowLeftRight size={22} />}
          color={
            analytics.exchangeDifference > 0
              ? "var(--aps-success)"
              : analytics.exchangeDifference < 0
              ? "var(--aps-danger)"
              : "var(--aps-brand-600)"
          }
        />

        <StatCard
          title={t("dailyClosing.expenses")}
          value={
            analytics.totalExpenses
          }
          icon={
            <Wallet
              size={22}
            />
          }
          color="var(--aps-brand-500)"
        />

        <StatCard
          title={t("dailyClosing.loans")}
          value={
            analytics.totalLoans
          }
          icon={
            <Landmark
              size={22}
            />
          }
          color="var(--aps-brand-500)"
        />

        <StatCard
          title={t("dailyClosing.bonuses")}
          value={
            analytics.totalBonuses
          }
          icon={
            <Gift
              size={22}
            />
          }
          color="var(--aps-success)"
        />

        <StatCard
          title={t("dailyClosing.branchDailyTargets")}
          value={analytics.totalBranchDailyTargets}
          icon={<Gift size={22} />}
          color="var(--aps-brand-600)"
        />

        <StatCard
          title={t("dailyClosing.expectedCash")}
          value={
            analytics.expectedCash
          }
          icon={
            <BadgeDollarSign
              size={22}
            />
          }
          color="var(--aps-success)"
        />

      </div>

      {/* ====================================================== */}
      {/* CASH RECONCILIATION */}
      {/* ====================================================== */}

      <div
        style={{
          ...cardStyle,

          padding: 28,

          marginBottom: 28
        }}
      >

        <div
          style={{
            display: "flex",

            justifyContent:
              "space-between",

            alignItems:
              "flex-start",

            flexWrap: "wrap",

            gap: 24
          }}
        >

          <div>

            <div
              style={{
                fontSize: 15,

                marginBottom: 10,

                color:
                  theme.colors.textSecondary
              }}
            >
              {t("dailyClosing.reconciliation")}
            </div>

            <div
              style={{
                fontSize:
                  isMobile ? 30 : 42,

                fontWeight: 800,

                color:
                  theme.colors.text
              }}
            >
              {currencyLabel(lang)}{" "}
              {formatMoney(
                analytics.expectedCash
              )}
            </div>

          </div>

          <div
            style={{
              flex: 1,

              minWidth: 320
            }}
          >

            <ReconRow
              title={t("dailyClosing.cashSales")}
              value={
                analytics.cashSales
              }
              positive
            />

            <ReconRow
              title={lang === "ar" ? "مرتجعات الكاش" : "Cash Refunds"}
              value={analytics.refundCash}
            />

            <ReconRow
              title={t("dailyClosing.expenses")}
              value={
                analytics.totalExpenses
              }
            />

            <ReconRow
              title={t("dailyClosing.loans")}
              value={
                analytics.totalLoans
              }
            />

            <ReconRow
              title={t("dailyClosing.bonuses")}
              value={
                analytics.totalBonuses
              }
            />

            <ReconRow
              title={t("dailyClosing.branchDailyTargets")}
              value={analytics.totalBranchDailyTargets}
            />

          </div>

        </div>

      </div>

{/* ====================================================== */}
{/* DAILY CLOSING - PROFESSIONAL SECTION */}
{/* ====================================================== */}

<div
  style={{
    ...cardStyle,
    padding: 0,
    overflow: "hidden",
    marginBottom: 28,
    borderRadius: 24,
  }}
>
  {/* HEADER */}
  <div
    style={{
      padding: isMobile ? 18 : "24px 28px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 16,
      background: "linear-gradient(135deg, var(--aps-surface) 0%, var(--aps-surface) 100%)",
      borderBottom: "1px solid var(--aps-surface-soft)",
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <div
        style={{
          width: 48,
          height: 48,
          minWidth: 48,
          borderRadius: 15,
          background: "var(--aps-surface-soft)",
          color: "var(--aps-brand-600)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <BadgeDollarSign size={25} />
      </div>

      <div>
        <div
          style={{
            fontSize: isMobile ? 18 : 21,
            fontWeight: 850,
            color: "var(--aps-brand-800)",
            marginBottom: 5,
          }}
        >
          {t("dailyClosing.closeDailyCash")}
        </div>

        <div
          style={{
            fontSize: 12,
            color: "var(--aps-brand-600)",
          }}
        >
          {lang === "ar"
            ? "مراجعة المبالغ الفعلية ومطابقتها مع حسابات النظام"
            : "Review actual amounts and reconcile them with system balances"}
        </div>
      </div>
    </div>

    {/* STATUS */}
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "9px 14px",
        borderRadius: 30,
        background: !closingStatusLoaded
          ? "var(--aps-surface-soft)"
          : alreadyClosed
          ? "var(--aps-surface-soft)"
          : wasReopened
          ? "var(--aps-surface-soft)"
          : "var(--aps-surface)",
        color: !closingStatusLoaded
          ? "var(--aps-brand-600)"
          : alreadyClosed
          ? "var(--aps-success)"
          : wasReopened
          ? "var(--aps-brand-700)"
          : "var(--aps-brand-600)",
        fontSize: 12,
        fontWeight: 800,
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: "50%",
          background: "currentColor",
        }}
      />

      {!closingStatusLoaded
        ? lang === "ar"
          ? "جارٍ التحقق..."
          : "Checking..."
        : alreadyClosed
        ? lang === "ar"
          ? "اليومية مغلقة"
          : "Daily Closed"
        : wasReopened
        ? lang === "ar"
          ? "تمت إعادة الفتح"
          : "Reopened"
        : lang === "ar"
        ? "جاهزة للإغلاق"
        : "Ready to Close"}
    </div>
  </div>

  {/* BODY */}
  <div
    style={{
      display: "grid",
      gridTemplateColumns: isMobile
        ? "1fr"
        : "minmax(0, 1.35fr) minmax(310px, 0.85fr)",
      gap: 0,
    }}
  >
    {/* LEFT: INPUTS */}
    <div
      style={{
        padding: isMobile ? 18 : 28,
        minWidth: 0,
      }}
    >
      <div style={{ marginBottom: 22 }}>
        <div
          style={{
            fontSize: 16,
            fontWeight: 800,
            color: theme.colors.text,
            marginBottom: 6,
          }}
        >
          {lang === "ar" ? "المبالغ الفعلية" : "Actual Amounts"}
        </div>

        <div
          style={{
            fontSize: 12,
            color: theme.colors.textSecondary,
          }}
        >
          {lang === "ar"
            ? "أدخل المبالغ الموجودة فعليًا في الفرع"
            : "Enter the actual amounts available at the branch"}
        </div>
      </div>

      {/* PAYMENT INPUTS */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile
            ? "1fr"
            : "repeat(3, minmax(0, 1fr))",
          gap: 13,
          marginBottom: 22,
        }}
      >
        {/* CASH */}
        <div
          style={{
            padding: 15,
            border: "1px solid var(--aps-surface-soft)",
            borderRadius: 17,
            background: alreadyClosed ? "var(--aps-surface)" : "var(--aps-surface)",
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              marginBottom: 15,
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "var(--aps-surface-soft)",
                color: "var(--aps-success)",
              }}
            >
              <Banknote size={18} />
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: "var(--aps-brand-800)" }}>
                {t("dailyClosing.actualCash")}
              </div>
              <div style={{ fontSize: 10, color: "var(--aps-brand-600)", marginTop: 3 }}>
                {lang === "ar" ? "النقدية" : "Cash"}
              </div>
            </div>
          </div>

          <input
            type="number"
            min="0"
            inputMode="decimal"
            value={actualCash}
            disabled={!closingStatusLoaded || alreadyClosed}
            onChange={(e) => setActualCash(e.target.value)}
            onWheel={(e) => e.currentTarget.blur()}
            placeholder="0"
            style={{
              width: "100%",
              boxSizing: "border-box",
              height: 50,
              padding: "0 12px",
              border: "1px solid var(--aps-bg)",
              borderRadius: 11,
              background: alreadyClosed ? "var(--aps-surface-soft)" : "var(--aps-surface)",
              color: "var(--aps-brand-800)",
              fontSize: 19,
              fontWeight: 800,
              outline: "none",
              cursor: alreadyClosed ? "not-allowed" : "text",
              fontVariantNumeric: "tabular-nums",
              direction: "ltr",
              textAlign: "left",
            }}
          />
        </div>

        {/* VISA */}
        <div
          style={{
            padding: 15,
            border: "1px solid var(--aps-surface-soft)",
            borderRadius: 17,
            background: alreadyClosed ? "var(--aps-surface)" : "var(--aps-surface)",
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              marginBottom: 15,
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "var(--aps-surface-soft)",
                color: "var(--aps-brand-600)",
              }}
            >
              <CreditCard size={18} />
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: "var(--aps-brand-800)" }}>
                {lang === "ar" ? "الفيزا الفعلية" : "Actual Visa"}
              </div>
              <div style={{ fontSize: 10, color: "var(--aps-brand-600)", marginTop: 3 }}>
                {tt("فيزا", "Visa")}
              </div>
            </div>
          </div>

          <input
            type="number"
            min="0"
            inputMode="decimal"
            value={actualVisa}
            disabled={!closingStatusLoaded || alreadyClosed}
            onChange={(e) => setActualVisa(e.target.value)}
            onWheel={(e) => e.currentTarget.blur()}
            placeholder="0"
            style={{
              width: "100%",
              boxSizing: "border-box",
              height: 50,
              padding: "0 12px",
              border: "1px solid var(--aps-bg)",
              borderRadius: 11,
              background: alreadyClosed ? "var(--aps-surface-soft)" : "var(--aps-surface)",
              color: "var(--aps-brand-800)",
              fontSize: 19,
              fontWeight: 800,
              outline: "none",
              cursor: alreadyClosed ? "not-allowed" : "text",
              fontVariantNumeric: "tabular-nums",
              direction: "ltr",
              textAlign: "left",
            }}
          />
        </div>

        {/* INSTAPAY */}
        <div
          style={{
            padding: 15,
            border: "1px solid var(--aps-surface-soft)",
            borderRadius: 17,
            background: alreadyClosed ? "var(--aps-surface)" : "var(--aps-surface)",
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              marginBottom: 15,
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "var(--aps-brand-100)",
                color: "var(--aps-brand-800)",
              }}
            >
              <Smartphone size={18} />
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: "var(--aps-brand-800)" }}>
                {lang === "ar" ? "الإنستاباي الفعلي" : "Actual InstaPay"}
              </div>
              <div style={{ fontSize: 10, color: "var(--aps-brand-600)", marginTop: 3 }}>
                {tt("إنستاباي", "InstaPay")}
              </div>
            </div>
          </div>

          <input
            type="number"
            min="0"
            inputMode="decimal"
            value={actualInstapay}
            disabled={!closingStatusLoaded || alreadyClosed}
            onChange={(e) => setActualInstapay(e.target.value)}
            onWheel={(e) => e.currentTarget.blur()}
            placeholder="0"
            style={{
              width: "100%",
              boxSizing: "border-box",
              height: 50,
              padding: "0 12px",
              border: "1px solid var(--aps-bg)",
              borderRadius: 11,
              background: alreadyClosed ? "var(--aps-surface-soft)" : "var(--aps-surface)",
              color: "var(--aps-brand-800)",
              fontSize: 19,
              fontWeight: 800,
              outline: "none",
              cursor: alreadyClosed ? "not-allowed" : "text",
              fontVariantNumeric: "tabular-nums",
              direction: "ltr",
              textAlign: "left",
            }}
          />
        </div>
      </div>

      {/* NOTES */}
      <div style={{ marginBottom: 22 }}>
        <label
          style={{
            display: "block",
            fontSize: 13,
            fontWeight: 800,
            color: theme.colors.text,
            marginBottom: 9,
          }}
        >
          {t("dailyClosing.notes")}
        </label>

        <textarea
          value={closingNotes}
          disabled={!closingStatusLoaded || alreadyClosed}
          onChange={(e) => setClosingNotes(e.target.value)}
          rows={3}
          placeholder={t("dailyClosing.writeNotes")}
          style={{
            width: "100%",
            boxSizing: "border-box",
            border: "1px solid var(--aps-bg)",
            borderRadius: 14,
            padding: 15,
            resize: "vertical",
            outline: "none",
            fontFamily: "inherit",
            fontSize: 13,
            lineHeight: 1.7,
            background: alreadyClosed ? "var(--aps-surface-soft)" : "var(--aps-surface)",
            color: "var(--aps-brand-800)",
            cursor: alreadyClosed ? "not-allowed" : "text",
          }}
        />
      </div>

      {/* STATUS MESSAGES */}
      {alreadyClosed && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 11,
            padding: 15,
            borderRadius: 14,
            background: "var(--aps-surface)",
            border: "1px solid var(--aps-olive-soft)",
            color: "var(--aps-success)",
            marginBottom: 18,
          }}
        >
          <BadgeDollarSign size={20} />

          <div>
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 4 }}>
              {lang === "ar" ? "تم إغلاق اليومية بنجاح" : "Daily Closing Completed"}
            </div>
            <div style={{ fontSize: 11, lineHeight: 1.7 }}>
              {lang === "ar"
                ? "تم حفظ المبالغ. التعديل متوقف حاليًا، ويمكن للـ Owner إعادة فتح اليومية."
                : "Amounts are saved and editing is locked. The owner can reopen this day."}
            </div>
          </div>
        </div>
      )}

      {wasReopened && !alreadyClosed && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 11,
            padding: 15,
            borderRadius: 14,
            background: "var(--aps-surface-soft)",
            border: "1px solid var(--aps-brand-100)",
            color: "var(--aps-brand-700)",
            marginBottom: 18,
          }}
        >
          <RotateCcw size={19} />
          <div style={{ fontSize: 12, lineHeight: 1.8, fontWeight: 700 }}>
            {lang === "ar"
              ? "تمت إعادة فتح اليومية. يمكنك تعديل المبالغ وحفظ تقفيل جديد بعد الانتهاء."
              : "This day was reopened. You can edit the amounts and save a new closing."}
          </div>
        </div>
      )}

      {/* ACTIONS */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <AsyncActionButton
          type="button"
          onClick={handleSaveClosing}
          disabled={
            saving ||
            dailyCollectionsLoading ||
            !dailyCollectionsReady ||
            dailyCollectionsError ||
            branchDailyTargetsLoading ||
            !!branchDailyTargetsError ||
            !closingStatusLoaded ||
            alreadyClosed ||
            branchToUse === "all" ||
            branchToUse === ALL_ASSIGNED_BRANCHES
          }
          style={{
            minHeight: 50,
            padding: "0 25px",
            border: "none",
            borderRadius: 13,
            background:
              saving ||
              dailyCollectionsLoading ||
              !dailyCollectionsReady ||
              dailyCollectionsError ||
              branchDailyTargetsLoading ||
              !!branchDailyTargetsError ||
              !closingStatusLoaded ||
              alreadyClosed ||
              branchToUse === "all" ||
              branchToUse === ALL_ASSIGNED_BRANCHES
                ? "var(--aps-brand-600)"
                : theme.colors.primary,
            color: "var(--aps-surface)",
            fontSize: 13,
            fontWeight: 800,
            cursor:
              saving ||
              dailyCollectionsLoading ||
              !dailyCollectionsReady ||
              dailyCollectionsError ||
              branchDailyTargetsLoading ||
              !!branchDailyTargetsError ||
              !closingStatusLoaded ||
              alreadyClosed ||
              branchToUse === "all" ||
              branchToUse === ALL_ASSIGNED_BRANCHES
                ? "not-allowed"
                : "pointer",
            boxShadow: "0 5px 14px color-mix(in srgb, var(--aps-brand-600) 16%, transparent)",
            transition: "all 0.2s ease",
          }}
        >
          {alreadyClosed
            ? lang === "ar"
              ? "تم إغلاق اليومية"
              : "Already Closed"
            : saving
            ? lang === "ar"
              ? "جارٍ الحفظ..."
              : "Saving..."
            : branchToUse === "all" ||
              branchToUse === ALL_ASSIGNED_BRANCHES
            ? lang === "ar"
              ? "اختر فرع أولاً"
              : "Select Branch"
            : lang === "ar"
            ? "حفظ التقفيل اليومي"
            : "Save Daily Closing"}
        </AsyncActionButton>

        {alreadyClosed && isOwner && (
          <AsyncActionButton
            type="button"
            onClick={handleReopenClosing}
            disabled={reopening || saving}
            style={{
              minHeight: 50,
              padding: "0 22px",
              border: "1px solid var(--aps-brand-500)",
              borderRadius: 13,
              background: "var(--aps-surface-soft)",
              color: "var(--aps-brand-700)",
              fontSize: 12,
              fontWeight: 800,
              cursor: reopening || saving ? "not-allowed" : "pointer",
              opacity: reopening ? 0.65 : 1,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <RotateCcw size={16} />
            {reopening
              ? lang === "ar"
                ? "جارٍ إعادة الفتح..."
                : "Reopening..."
              : lang === "ar"
              ? "إعادة فتح اليومية"
              : "Reopen Daily Closing"}
          </AsyncActionButton>
        )}
      </div>
    </div>

    {/* RIGHT: RECONCILIATION SUMMARY */}
    <div
      style={{
        padding: isMobile ? 18 : 24,
        background: "var(--aps-surface)",
        borderInlineStart: isMobile ? "none" : "1px solid var(--aps-surface-soft)",
        borderTop: isMobile ? "1px solid var(--aps-surface-soft)" : "none",
        minWidth: 0,
      }}
    >
      <div style={{ marginBottom: 18 }}>
        <div
          style={{
            fontSize: 16,
            fontWeight: 850,
            color: "var(--aps-brand-800)",
            marginBottom: 5,
          }}
        >
          {lang === "ar" ? "ملخص المطابقة" : "Reconciliation Summary"}
        </div>

        <div style={{ fontSize: 11, color: "var(--aps-brand-600)" }}>
          {lang === "ar"
            ? "مقارنة المتوقع بالفعلي لكل وسيلة دفع"
            : "Expected versus actual for each payment method"}
        </div>
      </div>

      {/* CASH SUMMARY */}
      <div
        style={{
          padding: 17,
          background: "var(--aps-surface)",
          border: "1px solid var(--aps-brand-100)",
          borderRadius: 17,
          marginBottom: 13,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            marginBottom: 15,
          }}
        >
          <div
            style={{
              width: 33,
              height: 33,
              borderRadius: 10,
              background: "var(--aps-surface-soft)",
              color: "var(--aps-brand-600)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Banknote size={18} />
          </div>
          <span style={{ fontSize: 13, fontWeight: 850, color: "var(--aps-brand-600)" }}>
            {lang === "ar" ? "الكاش" : "Cash"}
          </span>
        </div>


<div
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 8,
  }}
>
  {[
    {
      label: lang === "ar" ? "المتوقع" : "Expected",
      value: analytics.expectedCash,
      color: "var(--aps-brand-600)",
    },
    {
      label: lang === "ar" ? "الفعلي" : "Actual",
      value: Number(actualCash || 0),
      color: "var(--aps-brand-600)",
    },
    {
      label: lang === "ar" ? "الفرق" : "Difference",
      value: cashDifference,
      color:
        differenceStatus === "matched"
          ? "var(--aps-success)"
          : differenceStatus === "over"
          ? "var(--aps-brand-700)"
          : "var(--aps-danger)",
    },
  ].map((item, index) => (
    <div
      key={index}
      style={{
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          color: "var(--aps-brand-600)",
          fontSize: 10,
          marginBottom: 7,
          fontWeight: 600,
          textAlign: "center",
        }}
      >
        {item.label}
      </div>

      <div
        dir="ltr"
        style={{
          width: "100%",
          fontSize: 13,
          fontWeight: 850,
          color: item.color,
          fontVariantNumeric: "tabular-nums",
          overflowWrap: "anywhere",
          textAlign: "center",
        }}
      >
        {formatMoney(item.value)}
      </div>
    </div>
  ))}
</div>

      </div>

      {/* VISA SUMMARY */}
      <div
        style={{
          padding: 16,
          background: "var(--aps-surface)",
          border: "1px solid var(--aps-surface-soft)",
          borderRadius: 16,
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 13 }}>
          <CreditCard size={17} color="var(--aps-brand-600)" />
          <span style={{ fontSize: 12, fontWeight: 850, color: "var(--aps-brand-800)" }}>
            {tt("فيزا", "Visa")}
          </span>
        </div>


<div
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 8,
  }}
>
  {[
    {
      label: lang === "ar" ? "المتوقع" : "Expected",
      value: analytics.expectedVisa,
    },
    {
      label: lang === "ar" ? "الفعلي" : "Actual",
      value: Number(actualVisa || 0),
    },
    {
      label: lang === "ar" ? "الفرق" : "Difference",
      value: visaDifference,
      color:
        visaDifferenceStatus === "matched"
          ? "var(--aps-success)"
          : visaDifferenceStatus === "over"
          ? "var(--aps-brand-700)"
          : "var(--aps-danger)",
    },
  ].map((item, index) => (
    <div
      key={index}
      style={{
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          color: "var(--aps-brand-600)",
          fontSize: 10,
          marginBottom: 7,
          fontWeight: 600,
          textAlign: "center",
        }}
      >
        {item.label}
      </div>

      <div
        dir="ltr"
        style={{
          width: "100%",
          fontSize: 12,
          fontWeight: 800,
          color: item.color || "var(--aps-brand-800)",
          fontVariantNumeric: "tabular-nums",
          overflowWrap: "anywhere",
          textAlign: "center",
        }}
      >
        {formatMoney(item.value)}
      </div>
    </div>
  ))}
</div>

      </div>

      {/* INSTAPAY SUMMARY */}
      <div
        style={{
          padding: 16,
          background: "var(--aps-surface)",
          border: "1px solid var(--aps-surface-soft)",
          borderRadius: 16,
          marginBottom: 15,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 13 }}>
          <Smartphone size={17} color="var(--aps-brand-800)" />
          <span style={{ fontSize: 12, fontWeight: 850, color: "var(--aps-brand-800)" }}>
            {tt("إنستاباي", "InstaPay")}
          </span>
        </div>


<div
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 8,
  }}
>
  {[
    {
      label: lang === "ar" ? "المتوقع" : "Expected",
      value: analytics.expectedInstapay,
    },
    {
      label: lang === "ar" ? "الفعلي" : "Actual",
      value: Number(actualInstapay || 0),
    },
    {
      label: lang === "ar" ? "الفرق" : "Difference",
      value: instapayDifference,
      color:
        instapayDifferenceStatus === "matched"
          ? "var(--aps-success)"
          : instapayDifferenceStatus === "over"
          ? "var(--aps-brand-700)"
          : "var(--aps-danger)",
    },
  ].map((item, index) => (
    <div
      key={index}
      style={{
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          color: "var(--aps-brand-600)",
          fontSize: 10,
          marginBottom: 7,
          fontWeight: 600,
          textAlign: "center",
        }}
      >
        {item.label}
      </div>

      <div
        dir="ltr"
        style={{
          width: "100%",
          fontSize: 12,
          fontWeight: 800,
          color: item.color || "var(--aps-brand-800)",
          fontVariantNumeric: "tabular-nums",
          overflowWrap: "anywhere",
          textAlign: "center",
        }}
      >
        {formatMoney(item.value)}
      </div>
    </div>
  ))}
</div>

      </div>

      {/* FINAL MATCH STATUS */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 11,
          padding: 15,
          borderRadius: 15,
          background: allPaymentsMatched ? "var(--aps-surface-soft)" : "var(--aps-brand-100)",
          border: `1px solid ${allPaymentsMatched ? "var(--aps-olive-soft)" : "var(--aps-warning-soft)"}`,
          color: allPaymentsMatched ? "var(--aps-success)" : "var(--aps-brand-700)",
        }}
      >
        <div
          style={{
            width: 34,
            height: 34,
            minWidth: 34,
            borderRadius: 11,
            background: allPaymentsMatched ? "var(--aps-olive-soft)" : "var(--aps-warning-soft)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {allPaymentsMatched
            ? <BadgeDollarSign size={19} />
            : <AlertCircle size={19} />}
        </div>

        <div>
          <div style={{ fontSize: 12, fontWeight: 850, marginBottom: 4 }}>
            {allPaymentsMatched
              ? lang === "ar"
                ? "كل الحسابات مطابقة"
                : "All Payments Matched"
              : lang === "ar"
              ? "يوجد فرق في وسائل الدفع"
              : "Payment Differences Found"}
          </div>

          <div style={{ fontSize: 10, opacity: 0.85 }}>
            {allPaymentsMatched
              ? lang === "ar"
                ? "الأرصدة الفعلية متوافقة مع الأرصدة المتوقعة"
                : "Actual balances match expected balances"
              : lang === "ar"
              ? "راجع الفروق قبل إتمام التقفيل"
              : "Review the differences before closing"}
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

      {/* ====================================================== */}
      {/* TABLES */}
      {/* ====================================================== */}

      <div
        style={{
          display: "grid",

          gridTemplateColumns:

  isMobile
    ? "1fr"
    : "repeat(auto-fit,minmax(500px,1fr))",

          gap: 22
        }}
      >

        {/* ====================================================== */}
        {/* REFUNDS */}
        {/* ====================================================== */}

        <TableCard
          title={t("dailyClosing.refundsTable")}
          icon={
            <RotateCcw
              size={18}
            />
          }
        >

          {todayRefunds.length ===
          0 ? (

            <EmptyState
  text={
    t("dailyClosing.noData")
  }
/>

          ) : (

            <TableWrapper>

              <table
                style={table}
              >

                <thead>

                  <tr>

                    <Th>
                      {t("dailyClosing.product")}
                    </Th>

                    <Th>
                      {t("dailyClosing.qty")}
                    </Th>

                    <Th>
                      {t("dailyClosing.amount")}
                    </Th>

                    <Th>
                      {t("dailyClosing.time")}
                    </Th>

                  </tr>

                </thead>

                <tbody>

                  {todayRefunds.map(
                    item => (

                      <tr
                        key={
                          item.id
                        }
                      >

                        <Td>
                          {
                            item.productName
                          }
                        </Td>

                        <Td>
                          {formatInteger(item.quantity, lang)}
                        </Td>

                        <Td
                          color="var(--aps-danger)"
                        >
                          {formatMoney(
                            item.price
                          )}
                        </Td>

                        <Td>
                          {formatDate(
                            item.refundDate,
                            lang
                          )}
                        </Td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </TableWrapper>

          )}

        </TableCard>

        {/* ====================================================== */}
        {/* EXPENSES */}
        {/* ====================================================== */}

        <TableCard
          title={t("dailyClosing.expensesTable")}
          icon={
            <Wallet
              size={18}
            />
          }
        >

          {todayExpenses.length ===
          0 ? (

            <EmptyState
  text={
    t("dailyClosing.noData")
  }
/>

          ) : (

            <TableWrapper>

              <table
                style={table}
              >

                <thead>

                  <tr>

                    <Th>
                      {t("dailyClosing.category")}
                    </Th>

                    <Th>
                      {t("dailyClosing.note")}
                    </Th>

                    <Th>
                      {t("dailyClosing.amount")}
                    </Th>

                    <Th>
                      {t("dailyClosing.time")}
                    </Th>

                  </tr>

                </thead>

                <tbody>

                  {todayExpenses.map(
                    item => (

                      <tr
                        key={
                          item.id
                        }
                      >

                        <Td>
                          {
                            item.category
                          }
                        </Td>

                        <Td>
                          {item.note ||
                            "-"}
                        </Td>

                        <Td
                          color="var(--aps-brand-500)"
                        >
                          {formatMoney(
                            item.amount
                          )}
                        </Td>

                        <Td>
                          {formatDate(
                            item.createdAt,
                            lang
                          )}
                        </Td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </TableWrapper>

          )}

        </TableCard>

      </div>

    </div>

  );

}

// ======================================================
// COMPONENTS
// ======================================================



function StatCard({
  title,
  value,
  icon,
  color,
  isMoney = true
}) {
  const { lang } = useTranslate();
  const isNegative = isMoney && Number(value) < 0;

  return (
    <div
      style={{
        ...cardStyle,
        padding: 18,
        minHeight: 125,
        borderRadius: 18,
        boxShadow: "0 2px 8px color-mix(in srgb, var(--aps-brand-800) 3.5%, transparent)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 16,
      }}
    >
      {/* Icon + Title */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          minWidth: 0,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            minWidth: 36,
            borderRadius: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: `${color}12`,
            color,
          }}
        >
          {icon}
        </div>

        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: theme.colors.textSecondary,
            lineHeight: 1.5,
          }}
        >
          {title}
        </div>
      </div>

      {/* Value */}
      <div
        dir="ltr"
        style={{
          fontSize: "clamp(24px, 3vw, 30px)",
          fontWeight: 800,
          color: isNegative
            ? "var(--aps-danger)"
            : theme.colors.text,
          textAlign: "right",
          lineHeight: 1.2,
          fontVariantNumeric: "tabular-nums",
          unicodeBidi: "isolate",
        }}
      >
        {isMoney ? formatMoney(value, lang) : (typeof value === "number" ? formatInteger(value, lang) : value)}
      </div>
    </div>
  );
}



function ReconRow({
  title,
  value,
  positive
}) {

  return (

    <div
      style={{
        display: "flex",

        justifyContent:
          "space-between",

        alignItems:
          "center",

        padding: "14px 0",

        borderBottom:
          `1px dashed ${theme.colors.border}`
      }}
    >

      <div
        style={{
          color:
            theme.colors.textSecondary,

          fontSize: 14
        }}
      >
        {title}
      </div>

      <div
        style={{
          fontWeight: 700,

          fontSize: 15,

          color: positive
            ? "var(--aps-success)"
            : "var(--aps-danger)"
        }}
      >
        {positive ? "+" : "-"} {formatMoney(value)}
      </div>

    </div>

  );

}

function TableCard({
  title,
  icon,
  children
}) {

  return (

    <div
      style={{
        ...cardStyle,

        overflow: "hidden"
      }}
    >

      <div
        style={{
          padding: "20px 24px",

          borderBottom:
            `1px solid ${theme.colors.border}`,

          display: "flex",

          alignItems: "center",

          gap: 10,

          fontWeight: 700,

          color:
            theme.colors.text
        }}
      >

        {icon}

        {title}

      </div>

      <div
        style={{
          padding: 16
        }}
      >
        {children}
      </div>

    </div>

  );

}

function TableWrapper({
  children
}) {

  return (

    <div
      style={{
        width: "100%",

        overflowX: "auto"
      }}
    >
      {children}
    </div>

  );

}

function EmptyState({
  text
}) {

  return (

    <div
      style={{
        minHeight: 240,

        display: "flex",

        alignItems:
          "center",

        justifyContent:
          "center",

        flexDirection:
          "column",

        gap: 12,

        color:
          theme.colors.textSecondary
      }}
    >

      <AlertCircle
        size={40}
        opacity={0.5}
      />

      <div
        style={{
          fontSize: 15
        }}
      >
        {text}
      </div>

    </div>

  );

}

function Th({
  children
}) {

  return (

    <th
      style={{
        padding: 16,

        fontSize: 14,

        fontWeight: 700,

        color:
          theme.colors.textSecondary,

        borderBottom:
          `1px solid ${theme.colors.border}`,

        whiteSpace:
          "nowrap",

        textAlign: "start",

        background:
          "var(--aps-surface)"
      }}
    >
      {children}
    </th>

  );

}

function Td({
  children,
  color
}) {

  return (

    <td
      style={{
        padding: 16,

        borderBottom:
          `1px solid ${theme.colors.borderLight}`,

        whiteSpace:
          "nowrap",

        fontSize: 14,

        fontWeight:
          color
            ? 700
            : 500,

        color:
          color ||
          theme.colors.text
      }}
    >
      {children}
    </td>

  );

}
function ClosingInfoRow({
  label,
  value,
  color
}) {

  return (

    <div
      style={{
        display: "flex",

        justifyContent:
          "space-between",

        alignItems:
          "center",

        padding: "14px 0",

        borderBottom:
          `1px dashed ${theme.colors.border}`
      }}
    >

      <div
        style={{
          color:
            theme.colors.textSecondary,

          fontSize: 14
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontWeight: 800,

          fontSize: 16,

          color:
            color ||
            theme.colors.text
        }}
      >
        {typeof value === "string"
  ? value.startsWith("+")
    ? `+${formatMoney(value.slice(1))}`
    : value
  : formatMoney(value)}
      </div>

    </div>

  );

}
const table = {
  width: "100%",

  borderCollapse:
    "collapse",

  minWidth: 520
};
