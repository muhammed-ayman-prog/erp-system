import { useCallback, useEffect, useMemo, useState } from "react";
import { httpsCallable } from "firebase/functions";
import {
  collection,
  getDocs,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import {
  ArrowLeftRight,
  Banknote,
  CreditCard,
  Download,
  Info,
  Landmark,
  Plus,
  Smartphone,
  Wallet,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import AppPageHeader from "../../components/ui/AppPageHeader";
import AppCard from "../../components/ui/AppCard";
import AppButton from "../../components/ui/AppButton";
import { db } from "../../firebaseDb";
import { functions } from "../../firebaseFunctions";
import { useTranslate } from "../../useTranslate";
import { useAuth } from "../../store/useAuth";
import { getBusinessDateKey, getBusinessMonthKey } from "../../utils/businessDay";
import "./treasury.css";

const ACCOUNT_KEYS = ["cash", "visa", "instapay"];
const CATEGORY_KEYS = ["rent", "taxes", "electricity", "water", "internet", "maintenance", "other"];

const todayBusinessDate = () => getBusinessDateKey(new Date());

const monthBounds = (month) => {
  const validMonth = /^\d{4}-\d{2}$/.test(month) ? month : getBusinessMonthKey();
  const [year, monthNumber] = validMonth.split("-").map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return {
    start: `${validMonth}-01`,
    end: `${validMonth}-${String(lastDay).padStart(2, "0")}`,
  };
};

const toAmount = (value) => {
  const amount = Number(value || 0);
  return Number.isFinite(amount) ? Math.round((amount + Number.EPSILON) * 100) / 100 : 0;
};

const movementTimestamp = (movement) => {
  const value = movement.createdAt;
  if (value?.toMillis) return value.toMillis();
  if (value?.seconds) return value.seconds * 1000;
  const parsed = value ? new Date(value).getTime() : 0;
  return Number.isFinite(parsed) ? parsed : 0;
};

const emptyTotals = () => ({ cash: 0, visa: 0, instapay: 0 });

const sumDeltas = (rows) => (rows || []).reduce((totals, row) => {
  totals.cash += toAmount(row.cashDelta);
  totals.visa += toAmount(row.visaDelta);
  totals.instapay += toAmount(row.instapayDelta);
  return totals;
}, emptyTotals());

const getBranchDisplayName = (branch, t) => {
  const labels = {
    "Abbas Akkad 1": "branchNames.abbasAkkad1",
    "Abbas Akkad 2": "branchNames.abbasAkkad2",
    "Abbas Akkad 3": "branchNames.abbasAkkad3",
    "City Stars": "branchNames.cityStars",
    "City Stars 2": "branchNames.cityStars2",
    "El Obour": "branchNames.elObour",
    "El Rehab": "branchNames.elRehab",
    Madinty: "branchNames.madinty",
  };
  return labels[branch.name] ? t(labels[branch.name]) : branch.name;
};

// Branch metadata is needed to populate the selector. Cache it for the current
// app session so reopening Treasury does not repeatedly read the branches collection.
let branchOptionsCache = null;
let branchOptionsCacheAt = 0;
let branchOptionsRequest = null;
const BRANCH_OPTIONS_CACHE_TTL_MS = 5 * 60 * 1000;

const loadBranchOptions = async () => {
  if (branchOptionsCache && Date.now() - branchOptionsCacheAt < BRANCH_OPTIONS_CACHE_TTL_MS) {
    return branchOptionsCache;
  }
  if (branchOptionsRequest) return branchOptionsRequest;

  branchOptionsRequest = getDocs(query(collection(db, "branches"), orderBy("name", "asc")))
    .then((snapshot) => snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .filter((branch) => branch.archived !== true && branch.isArchived !== true &&
        !["disabled", "inactive", "archived"].includes(String(branch.status || "").toLowerCase())))
    .then((rows) => {
      branchOptionsCache = rows;
      branchOptionsCacheAt = Date.now();
      return rows;
    })
    .finally(() => { branchOptionsRequest = null; });

  return branchOptionsRequest;
};

const createCallable = (name) => httpsCallable(functions, name);
const createRequestId = () => globalThis.crypto?.randomUUID?.() ||
  `aps_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;

function AccountCard({ account, value, label, icon: Icon, formatMoney }) {
  return (
    <AppCard className="treasury-account-card" padding="md" shadow="sm">
      <div className="treasury-account-heading">
        <span className={`treasury-account-icon is-${account}`}><Icon size={19} /></span>
        <span className="treasury-account-label">{label}</span>
      </div>
      <div className="treasury-account-value" dir="ltr">{formatMoney(value)}</div>
    </AppCard>
  );
}

function TreasuryModal({ title, onClose, children }) {
  return (
    <div className="treasury-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="treasury-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="treasury-modal-header">
          <h2>{title}</h2>
          <button type="button" className="treasury-icon-button" onClick={onClose} aria-label={title}>
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function MovementAmounts({ movement, formatNumber, t }) {
  return (
    <div className="treasury-movement-amounts">
      {ACCOUNT_KEYS.map((account) => {
        const value = toAmount(movement[`${account}Delta`]);
        return (
          <div className="treasury-mobile-amount" key={account}>
            <span>{t(`treasury.${account}`)}</span>
            <strong
              className={value > 0 ? "is-positive" : value < 0 ? "is-negative" : "is-zero"}
              dir="ltr"
            >
              {value > 0 ? "+" : value < 0 ? "−" : "—"}{value !== 0 ? formatNumber(Math.abs(value)) : ""}
            </strong>
          </div>
        );
      })}
    </div>
  );
}

export default function TreasuryPage() {
  const { t, lang } = useTranslate();
  const { user } = useAuth();
  const [month, setMonth] = useState(() => getBusinessMonthKey());
  const [branchFilter, setBranchFilter] = useState("");
  const [branches, setBranches] = useState([]);
  const [movements, setMovements] = useState([]);
  const [monthlySummaries, setMonthlySummaries] = useState([]);
  const [reversalMovements, setReversalMovements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [branchesLoading, setBranchesLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [modal, setModal] = useState("");
  const [saving, setSaving] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    branchId: "",
    businessDate: todayBusinessDate(),
    account: "cash",
    category: "rent",
    amount: "",
    description: "",
    notes: "",
    requestId: "",
  });
  const [transferForm, setTransferForm] = useState({
    branchId: "",
    businessDate: todayBusinessDate(),
    fromAccount: "visa",
    toAccount: "cash",
    amount: "",
    description: "",
    notes: "",
    requestId: "",
  });

  const isArabic = lang === "ar";
  const locale = isArabic ? "ar-EG" : "en-US";
  const formatNumber = useCallback((value) => new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(toAmount(value)), [locale]);
  const formatMoney = useCallback((value) => new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EGP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(toAmount(value)), [locale]);
  const formatDate = useCallback((value) => {
    const [year, monthNumber, day] = String(value || "").split("-").map(Number);
    if (!year || !monthNumber || !day) return value || "—";
    return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" })
      .format(new Date(year, monthNumber - 1, day));
  }, [locale]);
  const formatTime = useCallback((movement) => {
    const timestamp = movementTimestamp(movement);
    return timestamp ? new Intl.DateTimeFormat(locale, { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" }).format(new Date(timestamp)) : "—";
  }, [locale]);

  useEffect(() => {
    let active = true;
    setBranchesLoading(true);
    loadBranchOptions()
      .then((rows) => {
        if (active) setBranches(rows);
      })
      .catch((error) => {
        console.error("Treasury branches load failed", error);
        if (active) toast.error(t("treasury.loadError"));
      })
      .finally(() => {
        if (active) setBranchesLoading(false);
      });
    return () => { active = false; };
  }, [t]);

  useEffect(() => {
    let active = true;

    // Do not read financial collections until the Owner explicitly selects a branch
    // (or deliberately chooses the all-branches view).
    if (!branchFilter) {
      setMovements([]);
      setMonthlySummaries([]);
      setReversalMovements([]);
      setLoading(false);
      return () => { active = false; };
    }

    const { start, end } = monthBounds(month);
    setLoading(true);

    const movementConstraints = [
      where("businessDate", ">=", start),
      where("businessDate", "<=", end),
      orderBy("businessDate", "asc"),
    ];
    const summaryConstraints = [
      where("businessMonth", "<=", month),
      orderBy("businessMonth", "asc"),
    ];
    const reversalConstraints = [where("movementType", "==", "reversal")];
    if (branchFilter !== "all") {
      movementConstraints.unshift(where("branchId", "==", branchFilter));
      summaryConstraints.unshift(where("branchId", "==", branchFilter));
      reversalConstraints.unshift(where("branchId", "==", branchFilter));
    }

    Promise.all([
      getDocs(query(collection(db, "branchTreasuryMovements"), ...movementConstraints)),
      getDocs(query(collection(db, "branchTreasuryMonthlySummaries"), ...summaryConstraints)),
      getDocs(query(collection(db, "branchTreasuryMovements"), ...reversalConstraints)),
    ])
      .then(([movementSnapshot, summarySnapshot, reversalSnapshot]) => {
        if (!active) return;
        const movementRows = movementSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        movementRows.sort((a, b) => String(a.businessDate).localeCompare(String(b.businessDate)) ||
          movementTimestamp(a) - movementTimestamp(b) || a.id.localeCompare(b.id));
        setMovements(movementRows);
        setMonthlySummaries(summarySnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
        setReversalMovements(reversalSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      })
      .catch((error) => {
        console.error("Treasury data load failed", error);
        if (active) {
          setMovements([]);
          setMonthlySummaries([]);
          setReversalMovements([]);
          toast.error(t("treasury.loadError"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [branchFilter, month, refreshKey, t]);

  const monthMovements = useMemo(() => movements, [movements]);
  const openingSummaries = useMemo(() => monthlySummaries.filter((row) => row.businessMonth < month), [monthlySummaries, month]);
  const currentSummaries = useMemo(() => monthlySummaries.filter((row) => row.businessMonth <= month), [monthlySummaries, month]);
  const monthSummaryRows = useMemo(() => monthlySummaries.filter((row) => row.businessMonth === month), [monthlySummaries, month]);
  const openingBalances = useMemo(() => sumDeltas(openingSummaries), [openingSummaries]);
  const currentBalances = useMemo(() => sumDeltas(currentSummaries), [currentSummaries]);
  const monthNetChanges = useMemo(() => sumDeltas(monthSummaryRows), [monthSummaryRows]);
  const openingBalancesByBranch = useMemo(() => {
    const grouped = new Map();
    openingSummaries.forEach((summary) => {
      const current = grouped.get(summary.branchId) || emptyTotals();
      current.cash = toAmount(current.cash + toAmount(summary.cashDelta));
      current.visa = toAmount(current.visa + toAmount(summary.visaDelta));
      current.instapay = toAmount(current.instapay + toAmount(summary.instapayDelta));
      grouped.set(summary.branchId, current);
    });
    return grouped;
  }, [openingSummaries]);
  const monthCollections = useMemo(() => sumDeltas(monthMovements.filter((movement) =>
    ["daily_closing", "daily_closing_reversal"].includes(movement.movementType)
  )), [monthMovements]);
  const monthExpenses = useMemo(() => {
    const grossExpenses = monthMovements
      .filter((movement) => movement.movementType === "expense")
      .reduce((sum, movement) => sum + toAmount(movement.amount), 0);
    const reversals = monthMovements
      .filter((movement) => movement.movementType === "reversal" && movement.reversedMovementType === "expense")
      .reduce((sum, movement) => sum + toAmount(movement.amount), 0);
    return Math.max(0, grossExpenses - reversals);
  }, [monthMovements]);


  const branchNames = useMemo(() => new Map(branches.map((branch) => [branch.id, getBranchDisplayName(branch, t)])), [branches, t]);

  const rowsWithBalances = useMemo(() => {
    const balancesByBranch = new Map();
    const reversedMovementIds = new Set(reversalMovements
      .filter((movement) => movement.originalMovementId)
      .map((movement) => movement.originalMovementId));
    return monthMovements.map((movement) => {
      const balances = balancesByBranch.get(movement.branchId) || {
        ...(openingBalancesByBranch.get(movement.branchId) || emptyTotals()),
      };
      balances.cash = toAmount(balances.cash + toAmount(movement.cashDelta));
      balances.visa = toAmount(balances.visa + toAmount(movement.visaDelta));
      balances.instapay = toAmount(balances.instapay + toAmount(movement.instapayDelta));
      balancesByBranch.set(movement.branchId, balances);
      return {
        ...movement,
        isReversed: reversedMovementIds.has(movement.id),
        runningBalances: { ...balances },
      };
    });
  }, [monthMovements, reversalMovements, openingBalancesByBranch]);

  const hasActionableMovements = rowsWithBalances.some((movement) =>
    ["expense", "transfer"].includes(movement.movementType) && !movement.isReversed
  );

  const refresh = () => setRefreshKey((value) => value + 1);
  const branchLabel = (branchId) => branchNames.get(branchId) || branchId || "—";

  const movementLabel = (movement) => {
    if (movement.movementType === "expense") {
      const categoryLabel = CATEGORY_KEYS.includes(movement.category)
        ? t(`treasury.categories.${movement.category}`)
        : t("treasury.categories.other");
      return `${t("treasury.expense")}: ${categoryLabel}${movement.description ? ` · ${movement.description}` : ""}`;
    }
    if (movement.movementType === "transfer") {
      const transferLabel = `${t("treasury.transfer")}: ${t(`treasury.${movement.fromAccount}`)} → ${t(`treasury.${movement.toAccount}`)}`;
      return movement.description ? `${transferLabel} · ${movement.description}` : transferLabel;
    }
    if (movement.movementType === "daily_closing_reversal") return t("treasury.closingReversal");
    if (movement.movementType === "reversal") {
      return movement.notes ? `${t("treasury.reversal")} · ${movement.notes}` : t("treasury.reversal");
    }
    return t("treasury.dailyClosing");
  };

  const openExpense = () => {
    setExpenseForm((current) => ({
      ...current,
      branchId: branchFilter && branchFilter !== "all" ? branchFilter : "",
      businessDate: todayBusinessDate(),
      amount: "",
      description: "",
      notes: "",
      requestId: createRequestId(),
    }));
    setModal("expense");
  };

  const openTransfer = () => {
    setTransferForm((current) => ({
      ...current,
      branchId: branchFilter && branchFilter !== "all" ? branchFilter : "",
      businessDate: todayBusinessDate(),
      amount: "",
      description: "",
      notes: "",
      requestId: createRequestId(),
    }));
    setModal("transfer");
  };

  const submitExpense = async (event) => {
    event.preventDefault();
    const amount = Number(expenseForm.amount);
    if (!expenseForm.branchId || !expenseForm.description.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast.error(t("treasury.completeRequired"));
      return;
    }
    setSaving(true);
    try {
      await createCallable("createBranchTreasuryExpense")({ ...expenseForm, amount });
      toast.success(t("treasury.expenseSaved"));
      setModal("");
      setBranchFilter(expenseForm.branchId);
      refresh();
    } catch (error) {
      console.error("Treasury expense failed", error);
      toast.error(t("treasury.saveError"));
    } finally {
      setSaving(false);
    }
  };

  const submitTransfer = async (event) => {
    event.preventDefault();
    const amount = Number(transferForm.amount);
    if (!transferForm.branchId || transferForm.fromAccount === transferForm.toAccount || !Number.isFinite(amount) || amount <= 0) {
      toast.error(t("treasury.completeRequired"));
      return;
    }
    setSaving(true);
    try {
      await createCallable("createBranchTreasuryTransfer")({ ...transferForm, amount });
      toast.success(t("treasury.transferSaved"));
      setModal("");
      setBranchFilter(transferForm.branchId);
      refresh();
    } catch (error) {
      console.error("Treasury transfer failed", error);
      toast.error(t("treasury.saveError"));
    } finally {
      setSaving(false);
    }
  };

  const reverseMovement = async (movement) => {
    const confirmed = window.confirm(t("treasury.reverseConfirm"));
    if (!confirmed) return;
    setSaving(true);
    try {
      await createCallable("reverseBranchTreasuryMovement")({ movementId: movement.id, reason: t("treasury.reversalReason") });
      toast.success(t("treasury.reversalSaved"));
      refresh();
    } catch (error) {
      console.error("Treasury reversal failed", error);
      toast.error(t("treasury.saveError"));
    } finally {
      setSaving(false);
    }
  };

  const buildExportRows = () => rowsWithBalances.map((row) => ({
    date: row.businessDate,
    branchName: branchLabel(row.branchId),
    description: movementLabel(row),
    cash: row.cashDelta || 0,
    visa: row.visaDelta || 0,
    instapay: row.instapayDelta || 0,
    cashBalance: row.runningBalances.cash,
    visaBalance: row.runningBalances.visa,
    instapayBalance: row.runningBalances.instapay,
  }));

  const exportExcel = async () => {
    try {
      const { exportToExcel } = await import("../../utils/exportReports");
      const summaryRows = ACCOUNT_KEYS.map((account) => ({
        account: t(`treasury.${account}`),
        openingBalance: openingBalances[account],
        monthlyChange: monthNetChanges[account],
        endingBalance: currentBalances[account],
      }));
      const succeeded = await exportToExcel(
        [
          { sheet: t("treasury.accountBalances"), data: summaryRows },
          { sheet: t("treasury.movementTitle"), data: buildExportRows() },
        ],
        `APS-Treasury-${month}`,
        { lang }
      );
      if (succeeded) toast.success(t("treasury.exportSuccess"));
    } catch (error) {
      console.error("Treasury Excel export failed", error);
      toast.error(t("treasury.exportError"));
    }
  };

  const exportPdf = async () => {
    try {
      const { exportReportBundleToPDF } = await import("../../utils/exportReports");
      const summary = [
        [t("treasury.totalBalance"), toAmount(currentBalances.cash + currentBalances.visa + currentBalances.instapay)],
        [t("treasury.openingBalance"), toAmount(openingBalances.cash + openingBalances.visa + openingBalances.instapay)],
        [t("treasury.cash"), toAmount(currentBalances.cash)],
        [t("treasury.visa"), toAmount(currentBalances.visa)],
        [t("treasury.instapay"), toAmount(currentBalances.instapay)],
        [t("treasury.monthCollections"), toAmount(monthCollections.cash + monthCollections.visa + monthCollections.instapay)],
        [t("treasury.generalExpenses"), toAmount(monthExpenses)],
      ];
      await exportReportBundleToPDF({
        reportType: "treasury",
        title: t("treasury.title"),
        period: `${month} · ${branchFilter === "all" ? t("treasury.allBranches") : branchLabel(branchFilter)}`,
        currencyNote: t("treasury.pdfCurrencyNote"),
        summary,
        sections: [{ title: t("treasury.movementTitle"), data: buildExportRows() }],
        isArabic,
      }, `APS-Treasury-${month}`);
      toast.success(t("treasury.exportSuccess"));
    } catch (error) {
      console.error("Treasury PDF export failed", error);
      toast.error(t("treasury.exportError"));
    }
  };

  const accountFormLabel = (key) => t(`treasury.${key}`);

  if (user?.role !== "owner") return null;

  return (
    <div className="treasury-page" dir={isArabic ? "rtl" : "ltr"}>
      <AppPageHeader
        title={t("treasury.title")}
        icon={<Wallet size={22} />}
        actions={(
          <div className="treasury-header-actions">
            <AppButton variant="secondary" size="md" leftIcon={<ArrowLeftRight size={16} />} onClick={openTransfer} disabled={saving}>
              {t("treasury.newTransfer")}
            </AppButton>
            <AppButton size="md" leftIcon={<Plus size={16} />} onClick={openExpense} disabled={saving}>
              {t("treasury.newExpense")}
            </AppButton>
          </div>
        )}
      />

      <section className="treasury-filters" aria-label={t("treasury.filters")}>
        <label className="treasury-field">
          <span>{t("treasury.branch")}</span>
          <select value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)} disabled={branchesLoading}>
            <option value="">{t("treasury.selectBranchPlaceholder")}</option>
            <option value="all">{t("treasury.allBranches")}</option>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{getBranchDisplayName(branch, t)}</option>)}
          </select>
        </label>
        <label className="treasury-field treasury-month-field">
          <span>{t("treasury.month")}</span>
          <div className="treasury-month-input-wrap">
            <input type="month" value={month} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }} />
          </div>
        </label>
        <div className="treasury-filter-actions">
          <AppButton variant="ghost" size="md" leftIcon={<Download size={16} />} onClick={exportExcel} disabled={!branchFilter || loading || rowsWithBalances.length === 0}>
            {t("treasury.exportExcel")}
          </AppButton>
          <AppButton variant="ghost" size="md" leftIcon={<Download size={16} />} onClick={exportPdf} disabled={!branchFilter || loading || rowsWithBalances.length === 0}>
            {t("treasury.exportPdf")}
          </AppButton>
        </div>
      </section>

      <div className="treasury-info-note">
        <Info size={17} />
        <span>{t("treasury.dailyExpenseNote")}</span>
      </div>

      {!branchFilter ? (
        <AppCard className="treasury-ledger-card treasury-selection-card" padding="lg">
          <div className="treasury-state">
            <Wallet size={30} />
            <strong>{t("treasury.selectBranchFirst")}</strong>
            <span>{t("treasury.selectBranchHint")}</span>
          </div>
        </AppCard>
      ) : (
        <>
          <section className="treasury-account-grid" aria-label={t("treasury.accountBalances")}>
            <AccountCard account="cash" value={currentBalances.cash} label={t("treasury.cash")} icon={Banknote} formatMoney={formatMoney} />
            <AccountCard account="visa" value={currentBalances.visa} label={t("treasury.visa")} icon={CreditCard} formatMoney={formatMoney} />
            <AccountCard account="instapay" value={currentBalances.instapay} label={t("treasury.instapay")} icon={Smartphone} formatMoney={formatMoney} />
          </section>

          <section className="treasury-summary-grid">
        <AppCard className="treasury-summary-card" padding="md">
          <span>{t("treasury.totalBalance")}</span>
          <strong dir="ltr">{formatMoney(currentBalances.cash + currentBalances.visa + currentBalances.instapay)}</strong>
        </AppCard>
        <AppCard className="treasury-summary-card" padding="md">
          <span>{t("treasury.monthCollections")}</span>
          <strong className="is-positive" dir="ltr">{formatMoney(monthCollections.cash + monthCollections.visa + monthCollections.instapay)}</strong>
        </AppCard>
        <AppCard className="treasury-summary-card" padding="md">
          <span>{t("treasury.generalExpenses")}</span>
          <strong className="is-negative" dir="ltr">{formatMoney(monthExpenses)}</strong>
        </AppCard>
      </section>

      <AppCard className="treasury-ledger-card" padding="md">
        <div className="treasury-ledger-heading">
          <div>
            <h2>{t("treasury.movementTitle")}</h2>
          </div>
          <span className="treasury-movement-count">{formatNumber(rowsWithBalances.length)} {t("treasury.movementsCount")}</span>
        </div>

        {hasActionableMovements && (
          <div className="treasury-action-note">
            <Info size={15} />
            <span>{t("treasury.actionsHint")}</span>
          </div>
        )}

        <div className="treasury-opening-balances">
          <div className="treasury-opening-label">
            <Landmark size={17} />
            <span>{t("treasury.openingBalance")}</span>
          </div>
          {ACCOUNT_KEYS.map((account) => (
            <div className="treasury-opening-item" key={account}>
              <span>{t(`treasury.${account}`)}</span>
              <strong dir="ltr">{formatMoney(openingBalances[account])}</strong>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="treasury-state" role="status">{t("treasury.loading")}</div>
        ) : rowsWithBalances.length === 0 ? (
          <div className="treasury-state">
            <Wallet size={28} />
            <strong>{t("treasury.noMovements")}</strong>
            <span>{t("treasury.noMovementsHint")}</span>
          </div>
        ) : (
          <div className="treasury-table-wrap">
            <table className="treasury-table">
              <thead>
                <tr>
                  <th>{t("treasury.date")}</th>
                  {branchFilter === "all" && <th>{t("treasury.branch")}</th>}
                  <th>{t("treasury.description")}</th>
                  <th>{t("treasury.cash")}</th>
                  <th>{t("treasury.visa")}</th>
                  <th>{t("treasury.instapay")}</th>
                  <th>{t("treasury.balanceAfter")}</th>
                  {hasActionableMovements && <th>{t("treasury.actions")}</th>}
                </tr>
              </thead>
              <tbody>
                {rowsWithBalances.map((movement) => (
                  <tr key={movement.id}>
                    <td className="treasury-date-cell">
                      <strong>{formatDate(movement.businessDate)}</strong>
                      <small>{formatTime(movement)}</small>
                    </td>
                    {branchFilter === "all" && <td>{branchLabel(movement.branchId)}</td>}
                    <td className="treasury-description-cell">
                      <strong>{movementLabel(movement)}</strong>
                      {movement.createdBy && <small>{movement.createdBy}</small>}
                    </td>
                    {ACCOUNT_KEYS.map((account) => {
                      const value = toAmount(movement[`${account}Delta`]);
                      return (
                        <td key={account} className={`treasury-delta ${value > 0 ? "is-positive" : value < 0 ? "is-negative" : "is-zero"}`} dir="ltr">
                          {value > 0 ? "+" : value < 0 ? "−" : "—"}{value !== 0 ? formatNumber(Math.abs(value)) : ""}
                        </td>
                      );
                    })}
                    <td>
                      <div className="treasury-running-balance">
                        <span>{t("treasury.cashShort")}: {formatNumber(movement.runningBalances.cash)}</span>
                        <span>{t("treasury.visaShort")}: {formatNumber(movement.runningBalances.visa)}</span>
                        <span>{t("treasury.instapayShort")}: {formatNumber(movement.runningBalances.instapay)}</span>
                      </div>
                    </td>
                    {hasActionableMovements && (
                      <td>
                        {(["expense", "transfer"].includes(movement.movementType)) && !movement.isReversed ? (
                          <button
                            type="button"
                            className="treasury-text-action"
                            onClick={() => reverseMovement(movement)}
                            disabled={saving}
                            title={t("treasury.actionsHint")}
                          >
                            {t("treasury.reverse")}
                          </button>
                        ) : (
                          <span className="treasury-action-unavailable">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={branchFilter === "all" ? 3 : 2}>{t("treasury.endingBalance")}</th>
                  <th className="treasury-ending-value" dir="ltr">{formatNumber(currentBalances.cash)}</th>
                  <th className="treasury-ending-value" dir="ltr">{formatNumber(currentBalances.visa)}</th>
                  <th className="treasury-ending-value" dir="ltr">{formatNumber(currentBalances.instapay)}</th>
                  <th colSpan={hasActionableMovements ? 2 : 1}>{formatMoney(currentBalances.cash + currentBalances.visa + currentBalances.instapay)}</th>
                </tr>
              </tfoot>
            </table>
            <div className="treasury-mobile-ledger">
              {rowsWithBalances.map((movement) => (
                <article className="treasury-mobile-movement" key={movement.id}>
                  <div className="treasury-mobile-movement-header">
                    <div>
                      <strong>{movementLabel(movement)}</strong>
                      <span>{formatDate(movement.businessDate)} · {formatTime(movement)}{branchFilter === "all" ? ` · ${branchLabel(movement.branchId)}` : ""}</span>
                    </div>
                    {(["expense", "transfer"].includes(movement.movementType)) && !movement.isReversed && (
                      <button
                        type="button"
                        className="treasury-text-action"
                        onClick={() => reverseMovement(movement)}
                        disabled={saving}
                        title={t("treasury.actionsHint")}
                      >
                        {t("treasury.reverse")}
                      </button>
                    )}
                  </div>
                  <MovementAmounts movement={movement} formatNumber={formatNumber} t={t} />
                  <div className="treasury-mobile-balances">
                    <span>{t("treasury.balanceAfter")}</span>
                    {ACCOUNT_KEYS.map((account) => (
                      <strong key={account}>{t(`treasury.${account}`)}: {formatNumber(movement.runningBalances[account])}</strong>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
          </AppCard>
        </>
      )}

      {modal === "expense" && (
        <TreasuryModal title={t("treasury.newExpenseTitle")} onClose={() => setModal("")}>
          <form className="treasury-form" onSubmit={submitExpense}>
            <label className="treasury-field">
              <span>{t("treasury.branch")}</span>
              <select value={expenseForm.branchId} onChange={(event) => setExpenseForm({ ...expenseForm, branchId: event.target.value })} required>
                <option value="" disabled>{t("treasury.selectBranchPlaceholder")}</option>
                {branches.map((branch) => <option value={branch.id} key={branch.id}>{getBranchDisplayName(branch, t)}</option>)}
              </select>
            </label>
            <label className="treasury-field">
              <span>{t("treasury.date")}</span>
              <input type="date" value={expenseForm.businessDate} max={todayBusinessDate()} onChange={(event) => setExpenseForm({ ...expenseForm, businessDate: event.target.value })} required />
            </label>
            <label className="treasury-field">
              <span>{t("treasury.category")}</span>
              <select value={expenseForm.category} onChange={(event) => setExpenseForm({ ...expenseForm, category: event.target.value })}>
                {CATEGORY_KEYS.map((category) => <option key={category} value={category}>{t(`treasury.categories.${category}`)}</option>)}
              </select>
            </label>
            <label className="treasury-field">
              <span>{t("treasury.paymentAccount")}</span>
              <select value={expenseForm.account} onChange={(event) => setExpenseForm({ ...expenseForm, account: event.target.value })}>
                {ACCOUNT_KEYS.map((account) => <option value={account} key={account}>{accountFormLabel(account)}</option>)}
              </select>
            </label>
            <label className="treasury-field">
              <span>{t("treasury.description")}</span>
              <input value={expenseForm.description} maxLength={200} onChange={(event) => setExpenseForm({ ...expenseForm, description: event.target.value })} placeholder={t("treasury.descriptionPlaceholder")} required />
            </label>
            <label className="treasury-field">
              <span>{t("treasury.amount")}</span>
              <input type="number" min="0.01" step="0.01" value={expenseForm.amount} onChange={(event) => setExpenseForm({ ...expenseForm, amount: event.target.value })} required />
            </label>
            <label className="treasury-field treasury-field-full">
              <span>{t("treasury.notes")}</span>
              <textarea value={expenseForm.notes} maxLength={1000} rows={2} onChange={(event) => setExpenseForm({ ...expenseForm, notes: event.target.value })} />
            </label>
            <div className="treasury-form-actions">
              <AppButton variant="secondary" onClick={() => setModal("")} disabled={saving}>{t("treasury.cancel")}</AppButton>
              <AppButton type="submit" loading={saving}>{t("treasury.saveExpense")}</AppButton>
            </div>
          </form>
        </TreasuryModal>
      )}

      {modal === "transfer" && (
        <TreasuryModal title={t("treasury.newTransferTitle")} onClose={() => setModal("")}>
          <form className="treasury-form" onSubmit={submitTransfer}>
            <label className="treasury-field">
              <span>{t("treasury.branch")}</span>
              <select value={transferForm.branchId} onChange={(event) => setTransferForm({ ...transferForm, branchId: event.target.value })} required>
                <option value="" disabled>{t("treasury.selectBranchPlaceholder")}</option>
                {branches.map((branch) => <option value={branch.id} key={branch.id}>{getBranchDisplayName(branch, t)}</option>)}
              </select>
            </label>
            <label className="treasury-field">
              <span>{t("treasury.date")}</span>
              <input type="date" value={transferForm.businessDate} max={todayBusinessDate()} onChange={(event) => setTransferForm({ ...transferForm, businessDate: event.target.value })} required />
            </label>
            <label className="treasury-field">
              <span>{t("treasury.fromAccount")}</span>
              <select value={transferForm.fromAccount} onChange={(event) => setTransferForm({ ...transferForm, fromAccount: event.target.value })}>
                {ACCOUNT_KEYS.map((account) => <option value={account} key={account}>{accountFormLabel(account)}</option>)}
              </select>
            </label>
            <label className="treasury-field">
              <span>{t("treasury.toAccount")}</span>
              <select value={transferForm.toAccount} onChange={(event) => setTransferForm({ ...transferForm, toAccount: event.target.value })}>
                {ACCOUNT_KEYS.map((account) => <option value={account} key={account}>{accountFormLabel(account)}</option>)}
              </select>
            </label>
            <label className="treasury-field">
              <span>{t("treasury.amount")}</span>
              <input type="number" min="0.01" step="0.01" value={transferForm.amount} onChange={(event) => setTransferForm({ ...transferForm, amount: event.target.value })} required />
            </label>
            <label className="treasury-field">
              <span>{t("treasury.description")}</span>
              <input value={transferForm.description} maxLength={200} onChange={(event) => setTransferForm({ ...transferForm, description: event.target.value })} placeholder={t("treasury.transferDescriptionPlaceholder")} />
            </label>
            <label className="treasury-field treasury-field-full">
              <span>{t("treasury.notes")}</span>
              <textarea value={transferForm.notes} maxLength={1000} rows={2} onChange={(event) => setTransferForm({ ...transferForm, notes: event.target.value })} />
            </label>
            <div className="treasury-form-actions">
              <AppButton variant="secondary" onClick={() => setModal("")} disabled={saving}>{t("treasury.cancel")}</AppButton>
              <AppButton type="submit" loading={saving}>{t("treasury.saveTransfer")}</AppButton>
            </div>
          </form>
        </TreasuryModal>
      )}
    </div>
  );
}
