import { formatInteger } from "../utils/numberFormat";
import { lazy, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Bell,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ClipboardCheck,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  FileBarChart2,
  Gift,
  HandCoins,
  Package,
  PackageSearch,
  Percent,
  Receipt,
  RefreshCw,
  RotateCcw,
  Repeat2,
  Target,
  TrendingUp,
  Trash2,
  Users,
  Wallet,
  Warehouse,
} from "lucide-react";
import { useTranslate } from "../useTranslate";
import { useAuth } from "../store/useAuth";
import useExecutiveDashboardData from "../hooks/useExecutiveDashboardData";
import useTransferRequests from "../features/operations/hooks/useTransferRequests";
import useIsMobile from "../hooks/useIsMobile";
import { PERMISSIONS } from "../constants/permissions";
import { hasPermission } from "../utils/permissions";
import { buildReportsModel, cairoDateKey, dateInRange, recordDateKey } from "../features/reports/utils/reportAnalytics";
import { normalizeBusinessDateKey, businessDateKeyToUtcDate } from "../utils/businessDay";
import AppButton from "../components/ui/AppButton";
import AppBadge from "../components/ui/AppBadge";
import AppCard from "../components/ui/AppCard";
import { getReturnAmount } from "../utils/returnAmount.js";
import { summarizeBonusRecords } from "../features/expenses/utils/bonusAnalytics.mjs";
import { sumDailyClosingActualCash } from "../utils/dailyClosingCash.mjs";
import { isActiveFinancialRecord } from "../features/expenses/utils/recordStatus.mjs";
import { isArchivedProduct } from "../utils/pricingVisibility";
import DashboardSkeleton from "../components/dashboard/skeleton/DashboardSkeleton";
import DeferredChart from "../components/ui/DeferredChart";
import "./Dashboard.css";

const DashboardTrendChart = lazy(() => import("../components/charts/DashboardTrendChart"));

function getToday() {
  return cairoDateKey(new Date());
}

function getMonthRange(monthKey) {
  const today = getToday();
  if (monthKey === today.slice(0, 7)) return { from: `${monthKey}-01`, to: today };
  const [year, month] = monthKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0, 12)).toISOString().slice(0, 10);
  return { from: `${monthKey}-01`, to: lastDay };
}

function getPreviousMonthRange() {
  const firstDay = new Date(`${getToday().slice(0, 7)}-01T12:00:00Z`);
  firstDay.setUTCDate(0);
  return getMonthRange(firstDay.toISOString().slice(0, 7));
}

function getLastSevenDaysRange() {
  const end = new Date(`${getToday()}T12:00:00Z`);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 6);
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

function getLastThirtyDaysRange(today) {
  const end = new Date(`${today}T12:00:00Z`);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 29);
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

function asTimestamp(value) {
  if (typeof value?.toMillis === "function") return value.toMillis();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  const parsed = value ? new Date(value).getTime() : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDate(value, locale) {
  if (!value) return "—";
  const businessDateKey = normalizeBusinessDateKey(value);
  const date = businessDateKey
    ? businessDateKeyToUtcDate(businessDateKey)
    : new Date(asTimestamp(value));
  if (!date || Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: businessDateKey ? "UTC" : "Africa/Cairo" }).format(date);
}

function formatMoney(value, locale, currency) {
  const formatted = formatInteger(Number(value) || 0, locale);
  return `${formatted} ${currency}`;
}

function formatNumber(value, locale) {
  return formatInteger(Number(value) || 0, locale);
}

function getGrowth(current, previous) {
  if (previous > 0) return ((current - previous) / previous) * 100;
  if (current > 0) return null;
  return 0;
}

function getGreetingKey() {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

function buildTopProducts(sales) {
  const productTotals = new Map();
  (sales || []).forEach((sale) => {
    (Array.isArray(sale.items) ? sale.items : []).forEach((item) => {
      const name = String(item.productName || item.name || item.productId || "").trim();
      const quantity = Number(item.qty ?? item.quantity ?? 0) || 0;
      if (!name || quantity <= 0) return;
      productTotals.set(name, (productTotals.get(name) || 0) + quantity);
    });
  });
  return [...productTotals.entries()]
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);
}

function buildCriticalStock(inventory, products, branches) {
  const productMap = new Map((products || []).map((product) => [product.id, product]));
  const branchMap = new Map((branches || []).map((branch) => [branch.id, branch.name]));
  const rows = [];

  (inventory || []).forEach((record) => {
    const product = productMap.get(record.productId) || {};
    if (isArchivedProduct(product)) return;

    const type = String(product.type || product.productType || "unknown").toLowerCase();
    const subCategory = String(product.subCategory || "").toLowerCase();
    let defaultThreshold = 5;
    if (type === "oil") defaultThreshold = 50;
    if (type === "container") {
      if (subCategory === "bottle") defaultThreshold = 30;
      else if (subCategory === "box") defaultThreshold = 15;
      else if (["sample", "samples"].includes(subCategory)) defaultThreshold = 10;
    }
    if (["product", "original"].includes(type)) defaultThreshold = 3;
    const hasConfiguredThreshold = product.minStock !== undefined
      && product.minStock !== null
      && product.minStock !== "";
    const configuredThreshold = Number(product.minStock);
    const threshold = hasConfiguredThreshold && Number.isFinite(configuredThreshold)
      ? Math.max(0, configuredThreshold)
      : defaultThreshold;

    const quantity = Number(record.quantity) || 0;
    if (quantity > threshold) return;
    rows.push({
      id: `${record.branchId || "branch"}:${record.productId || "product"}`,
      productName: product.name || product.productName || record.productName || record.productId || "—",
      branchName: branchMap.get(record.branchId) || record.branchName || "—",
      quantity,
      threshold,
      type,
      severity: quantity <= 0 ? "out" : quantity <= threshold / 2 ? "critical" : "low",
    });
  });

  rows.sort((a, b) => {
    const severity = { out: 0, critical: 1, low: 2 };
    return severity[a.severity] - severity[b.severity] || a.quantity - b.quantity;
  });
  return {
    rows,
    out: rows.filter((row) => row.severity === "out").length,
    low: rows.filter((row) => row.severity !== "out").length,
  };
}

function buildActivity(model, t) {
  const rows = [];
  const push = (record, type, title, amount, sign = 1) => {
    // Display the accounting/business date, but keep actual event time for ordering.
    const businessDate = type === "return"
      ? record.businessDate || record.refundDate || record.createdAt || record.date
      : record.businessDate || record.saleDate || record.transferDate || record.createdAt || record.date;
    const eventTimestamp = record.createdAt || record.refundDate || record.requestedAt || record.date;
    const millis = asTimestamp(eventTimestamp);
    rows.push({
      id: `${type}:${record.id || rows.length}`,
      type,
      title,
      branch: record.branchName || "—",
      amount: (Number(amount) || 0) * sign,
      date: businessDate,
      millis,
    });
  };

  (model.records.sales || []).forEach((sale) => push(sale, "sale", t("dashboard.executive.activitySale"), sale.total ?? sale.finalTotal ?? sale.netTotal));
  (model.records.returns || []).forEach((refund) => push(refund, "return", t("dashboard.executive.activityReturn"), getRefundPaymentAmount(refund), -1));
  (model.records.expenses || []).filter(isActiveFinancialRecord).forEach((expense) => push(expense, "expense", t("dashboard.executive.activityExpense"), expense.amount, -1));
  (model.records.purchases || []).forEach((purchase) => push(purchase, "purchase", t("dashboard.executive.activityPurchase"), 0));
  (model.records.loans || []).filter(isActiveFinancialRecord).forEach((loan) => push(loan, "loan", t("dashboard.executive.activityLoan"), loan.amount, -1));
  const employeeBonusRows = (model.records.employeeBonuses || (model.records.bonuses || []).filter((bonus) => bonus.bonusType !== "branch_daily")).filter(isActiveFinancialRecord);
  const branchDailyBonusRows = (model.records.branchDailyBonuses || []).filter(isActiveFinancialRecord);
  employeeBonusRows.forEach((bonus) => push(bonus, "bonus", t("dashboard.executive.activityBonus"), bonus.amount, -1));
  branchDailyBonusRows.forEach((bonus) => push(bonus, "bonus", t("dashboard.executive.activityBranchDailyBonus"), bonus.amount, -1));

  return rows.sort((a, b) => b.millis - a.millis).slice(0, 8);
}

function getRefundPaymentAmount(refund) {
  return getReturnAmount(refund);
}

function getDailyClosingStatus(closing) {
  if (!closing) return "missing";
  const statuses = [closing.differenceStatus, closing.visaDifferenceStatus, closing.instapayDifferenceStatus];
  if (statuses.some((status) => status && status !== "matched")) return "difference";
  if (statuses.every((status) => status === "matched")) return "matched";
  if (typeof closing.allPaymentsMatched === "boolean") {
    return closing.allPaymentsMatched ? "matched" : "difference";
  }
  return "unknown";
}

function buildPaymentSummary(sales, returns, exchanges = []) {
  const methods = [
    { key: "cash", labelKey: "paymentCash", color: "var(--aps-success)" },
    { key: "visa", labelKey: "paymentVisa", color: "var(--aps-primary)" },
    { key: "instapay", labelKey: "paymentInstapay", color: "var(--aps-info)" },
  ];
  const amounts = Object.fromEntries(methods.map(({ key }) => [key, {
    sales: 0,
    refunds: 0,
    exchangeCollected: 0,
    exchangeRefunded: 0,
  }]));

  (sales || []).forEach((sale) => {
    const total = Number(sale.total ?? sale.finalTotal ?? sale.netTotal ?? 0) || 0;
    const payments = Array.isArray(sale.payments) && sale.payments.length
      ? sale.payments
      : [{ method: sale.paymentMethod || "cash", amount: total }];
    payments.forEach((payment) => {
      const method = String(payment.method || "").toLowerCase();
      if (amounts[method]) amounts[method].sales += Math.max(0, Number(payment.amount) || 0);
    });
  });

  (returns || []).forEach((refund) => {
    if (refund.isExchange === true || String(refund.type || "").toLowerCase() === "exchange") return;
    const method = String(refund.refundPaymentMethod || "cash").toLowerCase();
    if (amounts[method]) amounts[method].refunds += getRefundPaymentAmount(refund);
  });

  (exchanges || []).forEach((exchange) => {
    methods.forEach(({ key }) => {
      amounts[key].exchangeCollected += Math.max(0, Number(exchange.cashInByMethod?.[key]) || 0);
      amounts[key].exchangeRefunded += Math.max(0, Number(exchange.cashOutByMethod?.[key]) || 0);
      amounts[key].sales += Math.max(0, Number(exchange.cashInByMethod?.[key]) || 0);
      amounts[key].refunds += Math.max(0, Number(exchange.cashOutByMethod?.[key]) || 0);
    });
  });

  const rows = methods.map((method) => ({
    ...method,
    ...amounts[method.key],
    net: amounts[method.key].sales - amounts[method.key].refunds,
  }));
  return {
    rows,
    totalSales: rows.reduce((sum, row) => sum + row.sales, 0),
    totalRefunds: rows.reduce((sum, row) => sum + row.refunds, 0),
    totalNet: rows.reduce((sum, row) => sum + row.net, 0),
  };
}

function buildDiscountSummary(sales) {
  const byBranch = new Map();
  let discount = 0;
  let subtotal = 0;
  (sales || []).forEach((sale) => {
    const amount = Math.max(0, Number(sale.discount) || 0);
    const total = Number(sale.total ?? sale.finalTotal ?? sale.netTotal ?? 0) || 0;
    const base = Number(sale.subtotal);
    const preDiscount = Number.isFinite(base) && base >= total ? base : total + amount;
    discount += amount;
    subtotal += preDiscount;
    const branchId = String(sale.branchId || "unknown");
    const row = byBranch.get(branchId) || { amount: 0, subtotal: 0 };
    row.amount += amount;
    row.subtotal += preDiscount;
    byBranch.set(branchId, row);
  });
  return {
    amount: discount,
    subtotal,
    rate: subtotal > 0 ? (discount / subtotal) * 100 : 0,
    byBranch,
  };
}

function buildWasteInsights(wasteRows, products, branches) {
  const productsById = new Map((products || []).map((product) => [product.id, product]));
  const branchesById = new Map((branches || []).map((branch) => [branch.id, branch.name]));
  const productsByKey = new Map();
  const branchesByIdTotals = new Map();
  const reasons = new Map();
  const operations = new Set();
  let oilQuantity = 0;
  let pieceQuantity = 0;

  (wasteRows || []).forEach((movement) => {
    const quantity = Math.max(0, Number(movement.quantity) || 0);
    if (!movement.productId || quantity <= 0) return;

    const product = productsById.get(movement.productId) || {};
    const movementProductType = String(movement.productType || "").toUpperCase();
    const storedProductType = String(product.type || product.productType || "").toLowerCase();
    const isOil = movementProductType === "RAW_OIL" || storedProductType === "oil";
    const unit = isOil ? "ML" : "PCS";
    const productName = movement.productName || product.name || product.productName || movement.productId;
    const productKey = `${unit}:${movement.productId}`;
    const productRow = productsByKey.get(productKey) || {
      productId: movement.productId,
      name: productName,
      quantity: 0,
      unit,
      entries: 0,
    };
    productRow.quantity += quantity;
    productRow.entries += 1;
    productsByKey.set(productKey, productRow);

    if (unit === "ML") oilQuantity += quantity;
    else pieceQuantity += quantity;

    const operationKey = movement.wasteOperationId || `legacy:${movement.id}`;
    operations.add(operationKey);

    const branchId = movement.branchId || "unknown";
    const branchRow = branchesByIdTotals.get(branchId) || {
      branchId,
      branchName: branchesById.get(branchId) || movement.branchName || "—",
      operations: new Set(),
      oilQuantity: 0,
      pieceQuantity: 0,
      entries: 0,
    };
    branchRow.operations.add(operationKey);
    branchRow.entries += 1;
    if (unit === "ML") branchRow.oilQuantity += quantity;
    else branchRow.pieceQuantity += quantity;
    branchesByIdTotals.set(branchId, branchRow);

    const reason = String(movement.wasteType || "unknown").toLowerCase();
    reasons.set(reason, (reasons.get(reason) || 0) + 1);
  });

  const productRows = [...productsByKey.values()];
  const branchRows = [...branchesByIdTotals.values()]
    .map((row) => ({ ...row, operations: row.operations.size }))
    .sort((a, b) => b.operations - a.operations || b.entries - a.entries);

  return {
    operationCount: operations.size,
    entryCount: (wasteRows || []).filter((row) => Number(row.quantity) > 0).length,
    oilQuantity,
    pieceQuantity,
    topOils: productRows.filter((row) => row.unit === "ML").sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    topItems: productRows.filter((row) => row.unit === "PCS").sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    branchRows: branchRows.slice(0, 5),
    reasonRows: [...reasons.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count),
  };
}

function buildFinancialInsights(records, branches) {
  const branchNames = new Map((branches || []).map((branch) => [branch.id, branch.name]));
  const expenses = (records.expenses || []).filter(isActiveFinancialRecord);
  const loans = (records.loans || []).filter(isActiveFinancialRecord);
  const bonuses = (records.employeeBonuses || (records.bonuses || []).filter((row) => row.bonusType !== "branch_daily")).filter(isActiveFinancialRecord);
  const branchDailyBonuses = (records.branchDailyBonuses || []).filter(isActiveFinancialRecord);
  const bonusSummary = summarizeBonusRecords(bonuses, branchDailyBonuses);
  const allBonusRows = [...bonuses, ...branchDailyBonuses];
  const categoryTotals = new Map();
  const branchExpenseTotals = new Map();

  expenses.forEach((expense) => {
    const category = String(expense.category || "Other").trim() || "Other";
    const categoryRow = categoryTotals.get(category) || { name: category, amount: 0, count: 0 };
    categoryRow.amount += Number(expense.amount) || 0;
    categoryRow.count += 1;
    categoryTotals.set(category, categoryRow);

    const branchId = expense.branchId || "unknown";
    const branchRow = branchExpenseTotals.get(branchId) || {
      id: branchId,
      name: branchNames.get(branchId) || expense.branchName || "—",
      amount: 0,
      count: 0,
    };
    branchRow.amount += Number(expense.amount) || 0;
    branchRow.count += 1;
    branchExpenseTotals.set(branchId, branchRow);
  });

  const groupEmployeeAmounts = (rows) => {
    const totals = new Map();
    rows.forEach((row) => {
      const employeeKey = row.employeeId || row.employeeName || "unknown";
      const employee = totals.get(employeeKey) || {
        id: employeeKey,
        name: row.employeeName || "—",
        amount: 0,
        count: 0,
      };
      employee.amount += Number(row.amount) || 0;
      employee.count += 1;
      totals.set(employeeKey, employee);
    });
    return [...totals.values()].sort((a, b) => b.amount - a.amount).slice(0, 5);
  };

  const groupBranchAmounts = (rows) => {
    const totals = new Map();
    rows.forEach((row) => {
      const branchId = row.branchId || "unknown";
      const branch = totals.get(branchId) || {
        id: branchId,
        name: branchNames.get(branchId) || row.branchName || "—",
        amount: 0,
        count: 0,
      };
      branch.amount += Number(row.amount) || 0;
      branch.count += 1;
      totals.set(branchId, branch);
    });
    return [...totals.values()].sort((a, b) => b.amount - a.amount).slice(0, 5);
  };

  return {
    expenses: {
      amount: expenses.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
      count: expenses.length,
      categories: [...categoryTotals.values()].sort((a, b) => b.amount - a.amount).slice(0, 5),
      branches: [...branchExpenseTotals.values()].sort((a, b) => b.amount - a.amount).slice(0, 4),
    },
    loans: {
      amount: loans.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
      count: loans.length,
      employees: new Set(loans.map((row) => row.employeeId || row.employeeName).filter(Boolean)).size,
      topEmployees: groupEmployeeAmounts(loans),
      branches: groupBranchAmounts(loans),
    },
    bonuses: {
      ...bonusSummary,
      topEmployees: groupEmployeeAmounts(bonuses),
      branches: groupBranchAmounts(allBonusRows),
    },
  };
}

function buildReorderSuggestions(coverageRows, limit = 6) {
  return (coverageRows || [])
    .filter((row) => Number.isFinite(Number(row.coverageDays)) && Number(row.coverageDays) <= 14 && Number(row.averagePerDay) > 0)
    .map((row) => ({
      ...row,
      recommendedQty: Math.max(0, Math.ceil((Number(row.averagePerDay) * 14) - Number(row.currentQuantity || 0))),
    }))
    .filter((row) => row.recommendedQty > 0)
    .sort((a, b) => Number(a.coverageDays) - Number(b.coverageDays))
    .slice(0, limit);
}

function getMonthEndForecast(netSales, range, today) {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const firstDay = `${today.slice(0, 7)}-01`;
  if (range.from !== firstDay || range.to !== today || netSales <= 0) return null;
  const elapsedDays = Number(today.slice(8, 10));
  const monthDays = new Date(Date.UTC(year, month, 0, 12)).getUTCDate();
  return {
    projected: (netSales / Math.max(1, elapsedDays)) * monthDays,
    elapsedDays,
    monthDays,
  };
}


function MetricCard({ icon: Icon, label, value, note, trend, tone = "primary", currency }) {
  return (
    <AppCard className={`aps-exec-metric is-${tone}`} padding="lg" shadow="xs">
      <div className="aps-exec-metric-head">
        <span className="aps-exec-metric-icon"><Icon size={19} strokeWidth={1.9} /></span>
        {trend && (
          <span className={`aps-exec-trend ${trend.value > 0 ? "is-up" : trend.value < 0 ? "is-down" : "is-flat"}`}>
            {trend.value > 0 ? <ArrowUpRight size={13} /> : trend.value < 0 ? <ArrowDownRight size={13} /> : null}
            {trend.label}
          </span>
        )}
      </div>
      <span className="aps-exec-metric-label">{label}</span>
      <strong className="aps-exec-metric-value">{value}{currency ? <small> {currency}</small> : null}</strong>
      {note && <span className="aps-exec-metric-note">{note}</span>}
    </AppCard>
  );
}

function SectionHeading({ icon: Icon, title, description, action }) {
  return (
    <div className="aps-exec-section-heading">
      <div className="aps-exec-section-title-wrap">
        <span className="aps-exec-section-icon"><Icon size={17} /></span>
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function EmptyState({ children }) {
  return <div className="aps-exec-empty"><span><BarChart3 size={20} /></span><p>{children}</p></div>;
}

function Dashboard() {
  const { t, lang } = useTranslate();
  const { user } = useAuth();
  const isArabic = lang === "ar";
  const isMobile = useIsMobile();
  const locale = lang === "ar" ? "ar-EG" : "en-US";
  const currency = t("common.currency");
  const [today, setToday] = useState(getToday);
  const [greetingKey, setGreetingKey] = useState(getGreetingKey);
  const [range, setRange] = useState(() => getMonthRange(today.slice(0, 7)));
  const [activePreset, setActivePreset] = useState("month");
  const dashboard = useExecutiveDashboardData();
  const canLoadOperationalRequests = ["owner", "supervisor"].includes(user?.role);
  const transferRequestState = useTransferRequests(user, canLoadOperationalRequests);
  const sourceFailed = (name) => dashboard.errors.some((item) => item.source === name);
  const salesReliable = !sourceFailed("sales");
  const returnsReliable = !sourceFailed("returns");
  const exchangesReliable = !sourceFailed("exchanges");
  const totalSalesReliable = salesReliable && exchangesReliable;
  const paymentReliable = salesReliable && returnsReliable && exchangesReliable;
  const netSalesReliable = paymentReliable;

  const model = useMemo(
    () => buildReportsModel(dashboard.data, range),
    [dashboard.data, range]
  );
  const previousExpenseAmount = useMemo(
    () => (dashboard.data.expenses || []).filter(isActiveFinancialRecord)
      .filter((expense) => dateInRange(expense, model.previousRange, ["businessDate", "createdAt"]))
      .reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0),
    [dashboard.data.expenses, model.previousRange]
  );
  const previousWasteRows = useMemo(
    () => (dashboard.data.stock || []).filter((movement) =>
      (String(movement.type || "").toLowerCase() === "waste" || String(movement.movementType || "").toUpperCase() === "WASTE")
      && dateInRange(movement, model.previousRange, ["businessDate", "createdAt"])
    ),
    [dashboard.data.stock, model.previousRange]
  );
  const inventoryRange = useMemo(() => getLastThirtyDaysRange(today), [today]);
  const inventoryModel = useMemo(
    () => buildReportsModel(dashboard.data, inventoryRange),
    [dashboard.data, inventoryRange]
  );

  const currentModel = useMemo(() => {
    const summary = model.summary;
    const previousNetSales = model.branchRows.reduce((sum, row) => sum + (Number(row.previousNetSales) || 0), 0);
    const previousInvoices = model.branchRows.reduce((sum, row) => sum + (Number(row.previousInvoiceCount) || 0), 0);
    const activityModel = { records: model.records };
    const discountSummary = buildDiscountSummary(model.records.sales);
    return {
      summary,
      previous: { netSales: previousNetSales, invoices: previousInvoices },
      branches: model.branchRows,
      employees: model.employeeRows,
      daily: model.dailyRows,
      hourlyRows: model.hourlyRows || [],
      peakHour: model.peakHour,
      quietHour: model.quietHour,
      branchHourlyRows: model.branchHourlyRows || [],
      topProducts: buildTopProducts(model.records.sales),
      oilTopRows: (model.oilTopRows || []).filter((row) => row.quantity > 0).slice(0, 5),
      inventoryHealth: buildCriticalStock(dashboard.data.inventory, dashboard.data.products, dashboard.data.branches),
      activity: buildActivity(activityModel, t),
      paymentSummary: buildPaymentSummary(model.records.sales, model.records.returns, model.records.exchanges),
      discountSummary,
      financialInsights: buildFinancialInsights(model.records, dashboard.data.branches),
      wasteInsights: buildWasteInsights(model.records.waste, dashboard.data.products, dashboard.data.branches),
      inventoryConsumption: model.inventoryConsumption,
      previousExpenseAmount,
      previousWasteInsights: buildWasteInsights(previousWasteRows, dashboard.data.products, dashboard.data.branches),
      reorderSuggestions: buildReorderSuggestions(inventoryModel.coverageRows),
      branchComparisons: model.branchRows.map((branch) => {
        const discount = discountSummary.byBranch.get(branch.id) || { amount: 0, subtotal: 0 };
        const branchHours = (model.branchHourlyRows || []).find((row) => row.branchId === branch.id);
        return {
          ...branch,
          discountAmount: discount.amount,
          discountRate: discount.subtotal > 0 ? (discount.amount / discount.subtotal) * 100 : 0,
          returnRate: branch.grossSales > 0 ? (branch.returnAmount / branch.grossSales) * 100 : 0,
          peakHour: branchHours?.peakHour || "—",
        };
      }),
    };
  }, [dashboard.data, inventoryModel, model, previousExpenseAmount, previousWasteRows, t]);

  const hasTargetsPermission = hasPermission(user, PERMISSIONS.TARGETS_VIEW);
  const branchTargetsReliable = hasTargetsPermission
    && user?.role !== "sales"
    && !sourceFailed("monthlyTargets");
  const employeeTargetsReliable = hasTargetsPermission
    && !sourceFailed("monthlyEmployeeTargets");
  const canSeeInventory = hasPermission(user, PERMISSIONS.INVENTORY_VIEW);
  const canSeeWaste = hasPermission(user, PERMISSIONS.WASTE_VIEW);
  const canSeeExpenses = hasPermission(user, PERMISSIONS.EXPENSES_VIEW);
  const canSeeBranchOverview = hasPermission(user, PERMISSIONS.REPORTS_VIEW) && ["owner", "supervisor", "branch_manager"].includes(user?.role);
  const inventoryReliable = canSeeInventory && !sourceFailed("inventory") && !sourceFailed("products");
  const wasteReliable = canSeeWaste && !sourceFailed("stock") && !sourceFailed("products");
  const expensesReliable = canSeeExpenses && !sourceFailed("expenses");
  const loansReliable = canSeeExpenses && !sourceFailed("loans");
  const bonusesReliable = canSeeExpenses && !sourceFailed("bonuses") && !sourceFailed("branchDailyTargets");
  const closingsReliable = !sourceFailed("dailyClosings");
  const canSeeDailyClosings = canSeeBranchOverview;
  const actualNetCash = canSeeDailyClosings && closingsReliable
    ? sumDailyClosingActualCash(
        dashboard.data.dailyClosings.filter((closing) =>
          dateInRange(closing, range, ["businessDate", "date", "createdAt"])
        )
      )
    : null;
  const targetBranches = currentModel.branches.filter((row) => Number(row.targetAmount) > 0);
  const targetTotal = targetBranches.reduce((sum, row) => sum + Number(row.targetAmount || 0), 0);
  const targetActual = targetBranches.reduce((sum, row) => sum + Number(row.netSales || 0), 0);
  const targetProgress = targetTotal > 0 ? (targetActual / targetTotal) * 100 : null;
  const previousGrowth = getGrowth(currentModel.summary.netSales, currentModel.previous.netSales);
  const invoiceGrowth = getGrowth(currentModel.summary.invoices, currentModel.previous.invoices);
  const branchSort = [...currentModel.branches].sort((a, b) => {
    if (branchTargetsReliable && targetBranches.length) return (b.achievement ?? -1) - (a.achievement ?? -1) || b.netSales - a.netSales;
    return b.netSales - a.netSales;
  }).slice(0, 6);
  const employeeHasTargets = employeeTargetsReliable && currentModel.employees.some((row) => Number(row.targetAmount) > 0);
  const personalPerformance = currentModel.employees.reduce((total, row) => ({
    netSales: total.netSales + (Number(row.netSales) || 0),
    grossSales: total.grossSales + (Number(row.grossSales) || 0),
    target: total.target + (Number(row.targetAmount) || 0),
    invoices: total.invoices + (Number(row.invoiceCount) || 0),
  }), { netSales: 0, grossSales: 0, target: 0, invoices: 0 });
  const personalTargetProgress = personalPerformance.target > 0
    ? (personalPerformance.netSales / personalPerformance.target) * 100
    : null;
  const personalAverageInvoice = personalPerformance.invoices > 0
    ? personalPerformance.grossSales / personalPerformance.invoices
    : 0;
  const employeeSort = [...currentModel.employees].sort((a, b) => (
    employeeHasTargets
      ? (b.achievement ?? -1) - (a.achievement ?? -1) || b.netSales - a.netSales
      : b.netSales - a.netSales
  )).slice(0, 6);
  const topProducts = currentModel.topProducts;
  const criticalItems = currentModel.inventoryHealth.rows.slice(0, 6);
  const reorderSuggestions = currentModel.reorderSuggestions;
  const maxBranchSales = Math.max(1, ...branchSort.map((row) => Number(row.netSales) || 0));
  const maxProductQty = Math.max(1, ...topProducts.map((row) => Number(row.quantity) || 0));
  const maxEmployeeSales = Math.max(1, ...employeeSort.map((row) => Number(row.netSales) || 0));
  const branchName = dashboard.data.branches.find((branch) => branch.id === dashboard.effectiveBranch)?.name;
  const paymentTotal = currentModel.paymentSummary.totalSales;
  const paymentRows = currentModel.paymentSummary.rows;
  const hasPaymentActivity = paymentRows.some((row) => row.sales > 0 || row.refunds > 0);
  const paymentSlices = paymentRows.reduce((state, row) => {
    const percent = paymentTotal > 0 ? (row.sales / paymentTotal) * 100 : 0;
    state.push({ ...row, start: state.length ? state[state.length - 1].end : 0, end: (state.length ? state[state.length - 1].end : 0) + percent });
    return state;
  }, []);
  const discountSummary = currentModel.discountSummary;
  const returnsRate = currentModel.summary.grossSales > 0
    ? (currentModel.summary.returns / currentModel.summary.grossSales) * 100
    : 0;
  const todayClosings = canSeeDailyClosings
    ? dashboard.data.dailyClosings.filter((closing) => recordDateKey(closing, ["businessDate", "date", "createdAt"]) === today)
    : [];
  const todayClosingByBranch = new Map(todayClosings.map((closing) => [closing.branchId, closing]));
  const todayActivityBranchIds = new Set([
    ...(dashboard.data.sales || [])
      .filter((sale) => !["cancelled", "canceled", "void", "deleted"].includes(String(sale.status || "").toLowerCase()))
      .filter((sale) => recordDateKey(sale, ["businessDate", "saleDate", "createdAt"]) === today)
      .map((sale) => sale.branchId),
    ...(dashboard.data.returns || [])
      .filter((refund) => refund?.status !== "reversed" && refund?.isReversed !== true)
      .filter((refund) => recordDateKey(refund, ["refundDate", "businessDate", "createdAt"]) === today)
      .map((refund) => refund.branchId),
  ].filter(Boolean));
  const branchesWithoutClosing = canSeeDailyClosings
    ? dashboard.data.branches.filter((branch) => todayActivityBranchIds.has(branch.id) && !todayClosingByBranch.has(branch.id))
    : [];
  const closingsRequiringReview = todayClosings.filter((closing) => getDailyClosingStatus(closing) !== "matched");
  const pendingTransferRequests = transferRequestState.requests.filter((request) => (request.status || "pending") === "pending");
  const actionableTransferRequests = pendingTransferRequests.filter((request) =>
    user?.role === "owner"
      ? request.requestedBy !== user?.uid
      : user?.role === "supervisor" && request.requestedBy !== user?.uid && request.requestedByRole === "branch_manager"
  );
  const forecast = getMonthEndForecast(currentModel.summary.netSales, range, today);
  const declineBranches = netSalesReliable
    ? currentModel.branches.filter((branch) => Number(branch.growth) <= -20)
    : [];
  const wasteIncreaseCount = wasteReliable
    ? Number(currentModel.wasteInsights.oilQuantity > 0 && currentModel.previousWasteInsights.oilQuantity > 0 && currentModel.wasteInsights.oilQuantity >= currentModel.previousWasteInsights.oilQuantity * 1.25)
      + Number(currentModel.wasteInsights.pieceQuantity > 0 && currentModel.previousWasteInsights.pieceQuantity > 0 && currentModel.wasteInsights.pieceQuantity >= currentModel.previousWasteInsights.pieceQuantity * 1.25)
    : 0;
  const expenseIncreaseRate = expensesReliable && currentModel.previousExpenseAmount > 0
    ? ((currentModel.financialInsights.expenses.amount - currentModel.previousExpenseAmount) / currentModel.previousExpenseAmount) * 100
    : null;
  const operationalAlerts = [
    ...(wasteIncreaseCount > 0 ? [{ key: "waste-increase", tone: "warning", count: wasteIncreaseCount, title: t("dashboard.executive.alertWasteIncrease"), detail: t("dashboard.executive.alertWasteIncreaseDetail"), to: "/waste" }] : []),
    ...(expenseIncreaseRate !== null && expenseIncreaseRate >= 25 ? [{ key: "expense-increase", tone: "warning", count: 1, title: t("dashboard.executive.alertExpenseIncrease"), detail: `${formatNumber(expenseIncreaseRate, locale, 1)}%`, to: "/expenses" }] : []),
    ...(canSeeInventory && inventoryReliable && currentModel.inventoryHealth.out > 0 ? [{ key: "out", tone: "danger", count: currentModel.inventoryHealth.out, title: t("dashboard.executive.alertOutOfStock"), detail: t("dashboard.executive.alertOutOfStockDetail"), to: "/inventory" }] : []),
    ...(canSeeInventory && inventoryReliable && currentModel.inventoryHealth.low > 0 ? [{ key: "low", tone: "warning", count: currentModel.inventoryHealth.low, title: t("dashboard.executive.alertLowStock"), detail: t("dashboard.executive.alertLowStockDetail"), to: "/inventory" }] : []),
    ...(canSeeBranchOverview && declineBranches.length ? [{ key: "decline", tone: "warning", count: declineBranches.length, title: t("dashboard.executive.alertSalesDrop"), detail: declineBranches.slice(0, 2).map((branch) => branch.name).join("، "), to: hasTargetsPermission ? "/targets" : "/" }] : []),
    ...(canSeeDailyClosings && closingsReliable && branchesWithoutClosing.length ? [{ key: "closing", tone: "warning", count: branchesWithoutClosing.length, title: t("dashboard.executive.alertClosingMissing"), detail: branchesWithoutClosing.slice(0, 2).map((branch) => branch.name).join("، "), to: "/daily-closing-history" }] : []),
    ...(canSeeDailyClosings && closingsReliable && closingsRequiringReview.length ? [{ key: "difference", tone: "danger", count: closingsRequiringReview.length, title: t("dashboard.executive.alertClosingDifference"), detail: t("dashboard.executive.alertClosingDifferenceDetail"), to: "/daily-closing-history" }] : []),
    ...(actionableTransferRequests.length ? [{ key: "transfers", tone: "info", count: actionableTransferRequests.length, title: t("dashboard.executive.alertPendingApprovals"), detail: t("dashboard.executive.alertPendingApprovalsDetail"), to: "/operations" }] : []),
  ];
  const hourlyMax = Math.max(1, ...currentModel.hourlyRows.map((row) => Number(row.sales) || 0));
  const branchComparisonRows = currentModel.branchComparisons.slice().sort((a, b) => b.netSales - a.netSales);
  const branchComparisonMax = Math.max(1, ...branchComparisonRows.map((row) => Number(row.netSales) || 0));
  const scopeLabel = user?.role === "sales"
    ? t("dashboard.executive.allAssignedBranches")
    : dashboard.effectiveBranch === "all"
      ? t("dashboard.executive.allBranches")
    : dashboard.effectiveBranch === "__all_assigned__"
      ? t("dashboard.executive.allAssignedBranches")
      : branchName || t("dashboard.executive.selectedBranch");
  const showTeamPerformance = canSeeBranchOverview;
  const greeting = t(`greetings.${greetingKey}`);
  const growthTrend = previousGrowth === null
    ? t("dashboard.executive.newCompared")
    : `${previousGrowth > 0 ? "+" : ""}${formatNumber(previousGrowth, locale, 1)}%`;
  const invoiceTrend = invoiceGrowth === null
    ? t("dashboard.executive.newCompared")
    : `${invoiceGrowth > 0 ? "+" : ""}${formatNumber(invoiceGrowth, locale, 1)}%`;

  const setPreset = (preset) => {
    setActivePreset(preset);
    if (preset === "today") setRange({ from: today, to: today });
    if (preset === "week") setRange(getLastSevenDaysRange());
    if (preset === "month") setRange(getMonthRange(today.slice(0, 7)));
    if (preset === "lastMonth") setRange(getPreviousMonthRange());
  };

  const handleDateChange = (key, value) => {
    if (!value) return;
    setActivePreset("custom");
    setRange((previous) => {
      const next = { ...previous, [key]: value };
      if (next.from && next.to && next.from > next.to) {
        if (key === "from") next.to = value;
        else next.from = value;
      }
      return next;
    });
  };

  const refreshLabel = dashboard.loading ? t("dashboard.executive.refreshing") : t("dashboard.executive.refresh");
  const handleRefresh = () => {
    setToday(getToday());
    setGreetingKey(getGreetingKey());
    dashboard.refresh();
  };

  if (dashboard.noAuthorizedBranch) {
    return <div className="aps-exec-page"><div className="aps-exec-no-access"><Warehouse size={28} /><h1>{t("dashboard.title")}</h1><p>{t("dashboard.noAuthorizedBranch")}</p></div></div>;
  }
  if (dashboard.loading && !dashboard.refreshedAt) return <DashboardSkeleton />;

  return (
    <div className="aps-exec-page">
      <section className="aps-exec-hero">
        <div className="aps-exec-hero-content">
          <div className="aps-exec-eyebrow"><span className="aps-exec-live-dot" />{t("dashboard.executive.title")}</div>
          <div className="aps-exec-hero-title-row">
            <div>
              <p className="aps-exec-greeting">{greeting}{isArabic ? "، " : ", "}{user?.name || ""}</p>
              <h1>{t("dashboard.executive.headline")}</h1>
              <p className="aps-exec-hero-subtitle">{t("dashboard.executive.subtitle")}</p>
            </div>
            <div className="aps-exec-hero-mark"><BarChart3 size={34} strokeWidth={1.5} /></div>
          </div>
          <div className="aps-exec-hero-meta">
            <span><Warehouse size={14} />{scopeLabel}</span>
            <span><CalendarDays size={14} />{formatDate(range.from, locale)} – {formatDate(range.to, locale)}</span>
            {dashboard.refreshedAt && <span><Clock3 size={14} />{t("dashboard.executive.refreshed")} {new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(dashboard.refreshedAt)}</span>}
          </div>
        </div>
        <div className="aps-exec-hero-actions">
          <AppButton variant="secondary" size="md" leftIcon={<RefreshCw size={15} className={dashboard.loading ? "aps-exec-spin" : ""} />} onClick={handleRefresh} disabled={dashboard.loading}>{refreshLabel}</AppButton>
          {user?.role === "owner" && <Link to="/reports" className="aps-exec-report-link"><FileBarChart2 size={16} />{t("dashboard.executive.openReports")}</Link>}
        </div>
      </section>

      <AppCard className="aps-exec-filter-card" padding="md" shadow="xs">
        <div className="aps-exec-filter-layout">
          <div className="aps-exec-presets" role="group" aria-label={t("dashboard.executive.period")}>
            {[
              ["today", t("dashboard.executive.today")],
              ["week", t("dashboard.executive.last7Days")],
              ["month", t("dashboard.executive.thisMonth")],
              ["lastMonth", t("dashboard.executive.lastMonth")],
            ].map(([key, label]) => (
              <button key={key} type="button" className={activePreset === key ? "is-active" : ""} onClick={() => setPreset(key)}>{label}</button>
            ))}
          </div>
          <div className="aps-exec-date-range">
            <label><span>{t("dashboard.executive.from")}</span><input type="date" required value={range.from} max={range.to || today} onChange={(event) => handleDateChange("from", event.target.value)} /></label>
            <span className="aps-exec-date-separator">—</span>
            <label><span>{t("dashboard.executive.to")}</span><input type="date" required value={range.to} min={range.from} max={today} onChange={(event) => handleDateChange("to", event.target.value)} /></label>
          </div>
        </div>
      </AppCard>

      {dashboard.errors.length > 0 && (
        <div className="aps-exec-data-warning" role="status">
          <CircleAlert size={18} />
          <div><strong>{t("dashboard.executive.dataWarning")}</strong><p>{t("dashboard.executive.dataWarningDetail")}</p></div>
          <AppBadge color="warning">{formatNumber(dashboard.errors.length, locale)}</AppBadge>
        </div>
      )}

      <section className="aps-exec-metrics-grid" aria-label={t("dashboard.executive.periodSummary")}>
        <MetricCard icon={Wallet} tone="primary" label={t("dashboard.executive.netSales")} value={netSalesReliable ? formatMoney(currentModel.summary.netSales, locale, currency) : "—"} note={t("dashboard.executive.netSalesNote")} trend={netSalesReliable ? { value: previousGrowth || 0, label: growthTrend } : null} />
        <MetricCard icon={TrendingUp} tone="success" label={t("dashboard.executive.totalSales")} value={totalSalesReliable ? formatMoney(currentModel.summary.totalSales, locale, currency) : "—"} note={t("dashboard.executive.totalSalesNote")} />
        <MetricCard icon={Repeat2} tone="info" label={t("dashboard.executive.exchangeDifference")} value={totalSalesReliable ? formatMoney(currentModel.summary.exchangeNetSales, locale, currency) : "—"} note={t("dashboard.executive.exchangeDifferenceNote").replace("{count}", formatNumber(currentModel.summary.exchangeCount, locale))} />
        <MetricCard icon={RotateCcw} tone="warning" label={t("dashboard.executive.returns")} value={returnsReliable ? formatMoney(currentModel.summary.returns, locale, currency) : "—"} note={t("dashboard.executive.refundsByDate")} />
        <MetricCard icon={FileBarChart2} tone="info" label={t("dashboard.executive.invoices")} value={salesReliable ? formatNumber(currentModel.summary.invoices, locale) : "—"} note={t("dashboard.executive.previousPeriod")} trend={salesReliable ? { value: invoiceGrowth || 0, label: invoiceTrend } : null} />
        <MetricCard icon={BarChart3} tone="primary" label={t("dashboard.executive.averageInvoice")} value={netSalesReliable ? formatMoney(currentModel.summary.averageInvoice, locale, currency) : "—"} note={t("dashboard.executive.averageInvoiceNote")} />
        {canSeeExpenses && <MetricCard icon={Wallet} tone="danger" label={t("dashboard.executive.expenses")} value={sourceFailed("expenses") ? "—" : formatMoney(currentModel.summary.expenses, locale, currency)} note={t("dashboard.executive.expensesNote")} />}
        {canSeeDailyClosings && <MetricCard icon={Wallet} tone="success" label={t("dashboard.executive.actualNetCash")} value={closingsReliable ? formatMoney(actualNetCash, locale, currency) : "—"} note={t("dashboard.executive.actualNetCashNote")} />}
      </section>

      {(canSeeWaste || canSeeExpenses || (canSeeInventory && user?.role === "owner")) && (
        <>
          <SectionHeading icon={Receipt} title={t("dashboard.executive.operationsOverview")} description={t("dashboard.executive.operationsOverviewDescription")} />
          <section className="aps-exec-operations-grid">
            {canSeeWaste && (
              <AppCard className="aps-exec-panel aps-exec-waste-panel" padding="lg">
                <SectionHeading icon={Trash2} title={t("dashboard.executive.wasteOverview")} description={t("dashboard.executive.wasteOverviewDescription")} action={<Link to="/waste" className="aps-exec-inline-link">{t("dashboard.executive.openWaste")}</Link>} />
                {wasteReliable ? (
                  <>
                    <div className="aps-exec-waste-summary">
                      <div><span>{t("dashboard.executive.wasteOperations")}</span><strong>{formatNumber(currentModel.wasteInsights.operationCount, locale)}</strong></div>
                      <div><span>{t("dashboard.executive.wasteOilQuantity")}</span><strong>{formatNumber(currentModel.wasteInsights.oilQuantity, locale, 1)} <small>{t("common.ml")}</small></strong></div>
                      <div><span>{t("dashboard.executive.wastePieceQuantity")}</span><strong>{formatNumber(currentModel.wasteInsights.pieceQuantity, locale, 1)} <small>{t("common.pcs")}</small></strong></div>
                    </div>
                    {currentModel.wasteInsights.operationCount > 0 ? (
                      <div className="aps-exec-waste-detail-grid">
                        <div className="aps-exec-operation-list-block">
                          <strong>{t("dashboard.executive.wasteTopOils")}</strong>
                          {currentModel.wasteInsights.topOils.length ? currentModel.wasteInsights.topOils.map((row) => (
                            <div className="aps-exec-operation-row" key={`oil:${row.productId}`}><span>{row.name}</span><b>{formatNumber(row.quantity, locale, 1)} {t("common.ml")}</b></div>
                          )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noWasteProducts")}</p>}
                        </div>
                        <div className="aps-exec-operation-list-block">
                          <strong>{t("dashboard.executive.wasteTopItems")}</strong>
                          {currentModel.wasteInsights.topItems.length ? currentModel.wasteInsights.topItems.map((row) => (
                            <div className="aps-exec-operation-row" key={`item:${row.productId}`}><span>{row.name}</span><b>{formatNumber(row.quantity, locale, 1)} {t("common.pcs")}</b></div>
                          )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noWasteProducts")}</p>}
                        </div>
                        <div className="aps-exec-operation-list-block">
                          <strong>{t("dashboard.executive.wasteByBranch")}</strong>
                          {currentModel.wasteInsights.branchRows.length ? currentModel.wasteInsights.branchRows.map((row) => (
                            <div className="aps-exec-operation-row is-stacked" key={row.branchId}>
                              <span>{row.branchName}<small>{formatNumber(row.operations, locale)} {t("dashboard.executive.wasteOperationsShort")}</small></span>
                              <b>{formatNumber(row.oilQuantity, locale, 1)} {t("common.ml")} · {formatNumber(row.pieceQuantity, locale, 1)} {t("common.pcs")}</b>
                            </div>
                          )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noWasteBranches")}</p>}
                        </div>
                        <div className="aps-exec-operation-list-block">
                          <strong>{t("dashboard.executive.wasteByReason")}</strong>
                          {currentModel.wasteInsights.reasonRows.length ? currentModel.wasteInsights.reasonRows.map((row) => (
                            <div className="aps-exec-operation-row" key={row.key}><span>{row.key === "unknown" ? t("dashboard.executive.otherWasteReason") : t(`waste.types.${row.key}`)}</span><b>{formatNumber(row.count, locale)} {t("dashboard.executive.wasteEntriesShort")}</b></div>
                          )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noWasteReasons")}</p>}
                        </div>
                      </div>
                    ) : <EmptyState>{t("dashboard.executive.noWaste")}</EmptyState>}
                    <p className="aps-exec-discount-note">{t("dashboard.executive.wasteQuantityNote")}</p>
                  </>
                ) : <EmptyState>{t("dashboard.executive.wasteDataUnavailable")}</EmptyState>}
              </AppCard>
            )}

            {canSeeInventory && user?.role === "owner" && (
              <AppCard className="aps-exec-panel aps-exec-waste-panel" padding="lg">
                <SectionHeading
                  icon={Package}
                  title={isArabic ? "استهلاك الزيوت والكونتينرز" : "Oil & container consumption"}
                  description={isArabic ? "كمية الزيت والعبوات المباعة أو المهـدرة خلال الفترة المحددة." : "Oil and containers sold or wasted during the selected period."}
                  action={<Link to="/reports" className="aps-exec-inline-link">{isArabic ? "التقرير التفصيلي" : "Detailed report"}</Link>}
                />
                {!sourceFailed("stock") && !sourceFailed("products") ? (
                  <>
                    <div className="aps-exec-waste-summary">
                      <div><span>{isArabic ? "إجمالي الزيت المستهلك" : "Total oil consumption"}</span><strong>{formatNumber(currentModel.inventoryConsumption.oilSummary.operationalConsumption, locale)} <small>ML</small></strong></div>
                      <div><span>{isArabic ? "إجمالي الكونتينرز المستهلكة" : "Total containers consumed"}</span><strong>{formatNumber(currentModel.inventoryConsumption.containerSummary.operationalConsumption, locale)} <small>PCS</small></strong></div>
                    </div>
                    <div className="aps-exec-waste-detail-grid">
                      <div className="aps-exec-operation-list-block">
                        <strong>{isArabic ? "تفصيل استهلاك الزيت" : "Oil consumption breakdown"}</strong>
                        <div className="aps-exec-operation-row"><span>{isArabic ? "الزيت المباع" : "Oil sold"}</span><b>{formatNumber(currentModel.inventoryConsumption.oilSummary.salesOut, locale)} ML</b></div>
                        <div className="aps-exec-operation-row"><span>{isArabic ? "مرتجع زيت خام" : "Raw oil returned"}</span><b>{formatNumber(currentModel.inventoryConsumption.oilSummary.returnedToStock, locale)} ML</b></div>
                        <div className="aps-exec-operation-row"><span>{isArabic ? "هالك الزيت" : "Oil waste"}</span><b>{formatNumber(currentModel.inventoryConsumption.oilSummary.wasteOut, locale)} ML</b></div>
                      </div>
                      <div className="aps-exec-operation-list-block">
                        <strong>{isArabic ? "تفصيل استهلاك الكونتينرز" : "Container consumption breakdown"}</strong>
                        <div className="aps-exec-operation-row"><span>{isArabic ? "العبوات المباعة" : "Containers sold"}</span><b>{formatNumber(currentModel.inventoryConsumption.containerSummary.salesOut, locale)} PCS</b></div>
                        <div className="aps-exec-operation-row"><span>{isArabic ? "هالك العبوات" : "Container waste"}</span><b>{formatNumber(currentModel.inventoryConsumption.containerSummary.wasteOut, locale)} PCS</b></div>
                      </div>
                    </div>
                    <p className="aps-exec-discount-note">{isArabic ? "مرتجع العطر أو المنتج الجاهز يرجع كمخزون منتج جاهز، ولا يُخصم كمرتجع زيت خام." : "A returned perfume or ready product is restored as a finished item and is not deducted as a raw-oil return."}</p>
                  </>
                ) : <EmptyState>{isArabic ? "بيانات الاستهلاك غير مكتملة للصلاحيات أو الفترة المحددة." : "Consumption data is incomplete for the selected scope or period."}</EmptyState>}
              </AppCard>
            )}

            {canSeeExpenses && (
              <AppCard className="aps-exec-panel" padding="lg">
                <SectionHeading icon={Receipt} title={t("dashboard.executive.expenseBreakdown")} description={t("dashboard.executive.expenseBreakdownDescription")} action={<Link to="/expenses" className="aps-exec-inline-link">{t("dashboard.executive.openExpenses")}</Link>} />
                {expensesReliable ? (
                  <>
                    <div className="aps-exec-operation-total"><strong>{formatMoney(currentModel.financialInsights.expenses.amount, locale, currency)}</strong><span>{formatNumber(currentModel.financialInsights.expenses.count, locale)} {t("dashboard.executive.expenseTransactions")}</span></div>
                    <div className="aps-exec-finance-pair aps-exec-operation-sublist">
                      <div>
                        <span>{t("dashboard.executive.expenseToSalesRatio")}</span>
                        <strong>{netSalesReliable && currentModel.summary.netSales > 0 ? `${formatNumber((currentModel.financialInsights.expenses.amount / currentModel.summary.netSales) * 100, locale, 1)}%` : "—"}</strong>
                        <small>{t("dashboard.executive.expenseToSalesNote")}</small>
                      </div>
                      <div>
                        <span>{t("dashboard.executive.expensePeriodChange")}</span>
                        <strong>{expenseIncreaseRate !== null ? `${expenseIncreaseRate > 0 ? "+" : ""}${formatNumber(expenseIncreaseRate, locale, 1)}%` : "—"}</strong>
                        <small>{formatMoney(currentModel.previousExpenseAmount, locale, currency)} · {t("dashboard.executive.previousPeriod")}</small>
                      </div>
                    </div>
                    <div className="aps-exec-operation-list-block">
                      <strong>{t("dashboard.executive.topExpenseCategories")}</strong>
                      {currentModel.financialInsights.expenses.categories.length ? currentModel.financialInsights.expenses.categories.map((row) => (
                        <div className="aps-exec-operation-row" key={row.name}><span>{row.name}<small>{formatNumber(row.count, locale)} {t("dashboard.executive.transactionsShort")}</small></span><b>{formatMoney(row.amount, locale, currency)}</b></div>
                      )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noExpenseCategories")}</p>}
                    </div>
                    <div className="aps-exec-operation-list-block aps-exec-operation-sublist">
                      <strong>{t("dashboard.executive.expensesByBranch")}</strong>
                      {currentModel.financialInsights.expenses.branches.length ? currentModel.financialInsights.expenses.branches.map((row) => (
                        <div className="aps-exec-operation-row" key={row.name}><span>{row.name}</span><b>{formatMoney(row.amount, locale, currency)}</b></div>
                      )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noExpenseCategories")}</p>}
                    </div>
                  </>
                ) : <EmptyState>{t("dashboard.executive.expensesDataUnavailable")}</EmptyState>}
              </AppCard>
            )}

            {canSeeExpenses && (
              <AppCard className="aps-exec-panel" padding="lg">
                <SectionHeading icon={HandCoins} title={t("dashboard.executive.loansOverview")} description={t("dashboard.executive.loansOverviewDescription")} />
                {loansReliable ? (
                  <>
                    <div className="aps-exec-operation-total"><strong>{formatMoney(currentModel.financialInsights.loans.amount, locale, currency)}</strong><span>{formatNumber(currentModel.financialInsights.loans.count, locale)} {t("dashboard.executive.loanTransactions")} · {formatNumber(currentModel.financialInsights.loans.employees, locale)} {t("dashboard.executive.employeesShort")}</span></div>
                    <div className="aps-exec-operation-list-block">
                      <strong>{t("dashboard.executive.topLoanEmployees")}</strong>
                      {currentModel.financialInsights.loans.topEmployees.length ? currentModel.financialInsights.loans.topEmployees.map((row) => (
                        <div className="aps-exec-operation-row" key={row.id}><span>{row.name}<small>{formatNumber(row.count, locale)} {t("dashboard.executive.transactionsShort")}</small></span><b>{formatMoney(row.amount, locale, currency)}</b></div>
                      )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noLoans")}</p>}
                    </div>
                    <div className="aps-exec-operation-list-block aps-exec-operation-sublist">
                      <strong>{t("dashboard.executive.loansByBranch")}</strong>
                      {currentModel.financialInsights.loans.branches.length ? currentModel.financialInsights.loans.branches.map((row) => (
                        <div className="aps-exec-operation-row" key={row.id}><span>{row.name}<small>{formatNumber(row.count, locale)} {t("dashboard.executive.transactionsShort")}</small></span><b>{formatMoney(row.amount, locale, currency)}</b></div>
                      )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noLoans")}</p>}
                    </div>
                    <p className="aps-exec-discount-note">{t("dashboard.executive.loanDataNote")}</p>
                  </>
                ) : <EmptyState>{t("dashboard.executive.loansDataUnavailable")}</EmptyState>}
              </AppCard>
            )}

            {canSeeExpenses && (
              <AppCard className="aps-exec-panel" padding="lg">
                <SectionHeading icon={Gift} title={t("dashboard.executive.bonusesOverview")} description={t("dashboard.executive.bonusesOverviewDescription")} />
                {bonusesReliable ? (
                  <>
                    <div className="aps-exec-operation-total"><strong>{formatMoney(currentModel.financialInsights.bonuses.amount, locale, currency)}</strong><span>{formatNumber(currentModel.financialInsights.bonuses.count, locale)} {t("dashboard.executive.bonusTransactions")} · {formatNumber(currentModel.financialInsights.bonuses.employees, locale)} {t("dashboard.executive.employeesShort")}</span></div>
                    <p className="aps-exec-discount-note">{t("dashboard.executive.employeeBonusAmount")}: {formatMoney(currentModel.financialInsights.bonuses.employeeAmount, locale, currency)} · {t("dashboard.executive.branchDailyBonusAmount")}: {formatMoney(currentModel.financialInsights.bonuses.branchDailyAmount, locale, currency)}</p>
                    <div className="aps-exec-operation-list-block">
                      <strong>{t("dashboard.executive.topBonusEmployees")}</strong>
                      {currentModel.financialInsights.bonuses.topEmployees.length ? currentModel.financialInsights.bonuses.topEmployees.map((row) => (
                        <div className="aps-exec-operation-row" key={row.id}><span>{row.name}<small>{formatNumber(row.count, locale)} {t("dashboard.executive.transactionsShort")}</small></span><b>{formatMoney(row.amount, locale, currency)}</b></div>
                      )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noEmployeeBonuses")}</p>}
                    </div>
                    <div className="aps-exec-operation-list-block aps-exec-operation-sublist">
                      <strong>{t("dashboard.executive.bonusesByBranch")}</strong>
                      {currentModel.financialInsights.bonuses.branches.length ? currentModel.financialInsights.bonuses.branches.map((row) => (
                        <div className="aps-exec-operation-row" key={row.id}><span>{row.name}<small>{formatNumber(row.count, locale)} {t("dashboard.executive.transactionsShort")}</small></span><b>{formatMoney(row.amount, locale, currency)}</b></div>
                      )) : <p className="aps-exec-operation-empty">{t("dashboard.executive.noBonuses")}</p>}
                    </div>
                    <p className="aps-exec-discount-note">{t("dashboard.executive.bonusDataNote")}</p>
                  </>
                ) : <EmptyState>{t("dashboard.executive.bonusesDataUnavailable")}</EmptyState>}
              </AppCard>
            )}
          </section>
        </>
      )}

      <section className="aps-exec-insight-grid">
        <AppCard className="aps-exec-panel aps-exec-alerts-panel" padding="lg">
          <SectionHeading icon={Bell} title={t("dashboard.executive.alertCenter")} description={t("dashboard.executive.alertCenterDescription")} />
          {operationalAlerts.length ? (
            <div className="aps-exec-alert-list">
              {operationalAlerts.map((alert) => (
                <Link className={`aps-exec-alert-row is-${alert.tone}`} to={alert.to} key={alert.key}>
                  <span className="aps-exec-alert-icon">{alert.tone === "danger" ? <AlertTriangle size={16} /> : alert.tone === "warning" ? <CircleAlert size={16} /> : <ClipboardCheck size={16} />}</span>
                  <span className="aps-exec-alert-copy"><strong>{alert.title}</strong><small>{alert.detail}</small></span>
                  <b>{formatNumber(alert.count, locale)}</b>
                </Link>
              ))}
            </div>
          ) : <EmptyState><CircleCheck size={18} />{t("dashboard.executive.noOperationalAlerts")}</EmptyState>}
        </AppCard>

        <AppCard className="aps-exec-panel aps-exec-payments-panel" padding="lg">
          <SectionHeading icon={Wallet} title={t("dashboard.executive.paymentMix")} description={t("dashboard.executive.paymentMixDescription")} />
          {paymentReliable && hasPaymentActivity ? (
            <>
              {paymentTotal > 0 && <div className="aps-exec-payment-overview">
                <div className="aps-exec-payment-donut" style={{ background: `conic-gradient(${paymentSlices.map((row) => `${row.color} ${row.start}% ${row.end}%`).join(", ")})` }}>
                  <div><strong>{formatMoney(paymentTotal, locale, currency)}</strong><small>{t("dashboard.executive.totalCollected")}</small></div>
                </div>
                <div className="aps-exec-payment-legend">
                  {paymentRows.map((row) => (
                    <div className="aps-exec-payment-legend-row" key={row.key}>
                      <span><i style={{ background: row.color }} />{t(`dashboard.executive.${row.labelKey}`)}</span>
                      <b>{formatNumber(paymentTotal > 0 ? (row.sales / paymentTotal) * 100 : 0, locale, 1)}%</b>
                    </div>
                  ))}
                </div>
              </div>}
              <div className="aps-exec-payment-details">
                {paymentRows.map((row) => (
                  <div key={row.key}><span>{t(`dashboard.executive.${row.labelKey}`)}</span><b>{formatMoney(row.sales, locale, currency)}</b><small>{t("dashboard.executive.refundsByMethod")}: {formatMoney(row.refunds, locale, currency)}</small>{row.exchangeCollected > 0 && <small>{t("dashboard.executive.exchangeCollectedByMethod")}: {formatMoney(row.exchangeCollected, locale, currency)}</small>}{row.exchangeRefunded > 0 && <small>{t("dashboard.executive.exchangeRefundedByMethod")}: {formatMoney(row.exchangeRefunded, locale, currency)}</small>}</div>
                ))}
              </div>
            </>
          ) : <EmptyState>{paymentReliable ? t("dashboard.executive.noPaymentData") : t("dashboard.executive.incompletePaymentsData")}</EmptyState>}
        </AppCard>

        <AppCard className="aps-exec-panel aps-exec-discounts-panel" padding="lg">
          <SectionHeading icon={Percent} title={t("dashboard.executive.discountReturns")} description={t("dashboard.executive.discountReturnsDescription")} />
          <div className="aps-exec-finance-pair">
            <div><span>{t("dashboard.executive.totalDiscounts")}</span><strong>{salesReliable ? formatMoney(discountSummary.amount, locale, currency) : "—"}</strong><small>{formatNumber(discountSummary.rate, locale, 1)}% {t("dashboard.executive.ofPreDiscountSales")}</small></div>
            <div><span>{t("dashboard.executive.returnRate")}</span><strong>{netSalesReliable ? `${formatNumber(returnsRate, locale, 1)}%` : "—"}</strong><small>{netSalesReliable ? formatMoney(currentModel.summary.returns, locale, currency) : "—"}</small></div>
          </div>
          <p className="aps-exec-discount-note">{t("dashboard.executive.discountCaution")}</p>
        </AppCard>
      </section>

      {canSeeBranchOverview && forecast && netSalesReliable && (
        <AppCard className="aps-exec-forecast-card" padding="lg">
          <div className="aps-exec-forecast-icon"><TrendingUp size={20} /></div>
          <div className="aps-exec-forecast-copy"><strong>{t("dashboard.executive.monthEndForecast")}</strong><span>{t("dashboard.executive.monthEndForecastNote")}</span></div>
          <div className="aps-exec-forecast-value"><strong>{formatMoney(forecast.projected, locale, currency)}</strong><small>{t("dashboard.executive.projectedValue")}</small></div>
        </AppCard>
      )}

      <section className="aps-exec-main-grid">
        <AppCard className="aps-exec-panel aps-exec-trend-panel" padding="lg">
          <SectionHeading icon={Activity} title={t("dashboard.executive.salesTrend")} description={t("dashboard.executive.salesTrendDescription")} />
          <div className="aps-exec-chart-legend">
            <span><i className="is-net" />{t("dashboard.executive.netSalesLabel")}</span>
            <span><i className="is-gross" />{t("dashboard.executive.salesAfterDiscountsLabel")}</span>
            <span><i className="is-returns" />{t("dashboard.executive.returnsLabel")}</span>
          </div>
          {netSalesReliable && currentModel.daily.length ? (
            <DeferredChart
              component={DashboardTrendChart}
              className="aps-exec-chart"
              data={currentModel.daily}
              isMobile={isMobile}
              locale={locale}
              currency={currency}
              labels={{
                netSales: t("dashboard.executive.netSalesLabel"),
                grossSales: t("dashboard.executive.salesAfterDiscountsLabel"),
                returns: t("dashboard.executive.returnsLabel"),
              }}
              formatDate={formatDate}
              formatMoney={formatMoney}
              fallbackLabel={t("common.loading")}
            />
          ) : <EmptyState>{netSalesReliable ? t("dashboard.executive.noSalesInRange") : t("dashboard.executive.incompleteSalesData")}</EmptyState>}
          <p className="aps-exec-chart-footnote">{t("dashboard.executive.accountingNote")}</p>
        </AppCard>

        {canSeeBranchOverview && (
          <AppCard className="aps-exec-panel aps-exec-target-panel" padding="lg">
            <SectionHeading icon={Target} title={t("dashboard.executive.targetProgress")} description={t("dashboard.executive.targetProgressDescription")} />
            {branchTargetsReliable && netSalesReliable && targetTotal > 0 ? (
              <>
                <div className="aps-exec-target-value"><strong>{formatNumber(targetProgress, locale, 1)}%</strong><AppBadge color={targetProgress >= 100 ? "success" : "primary"}>{targetProgress >= 100 ? t("dashboard.executive.targetReached") : t("dashboard.executive.inProgress")}</AppBadge></div>
                <div className="aps-exec-target-track"><span style={{ width: `${Math.min(100, Math.max(0, targetProgress))}%` }} /></div>
                <div className="aps-exec-target-meta"><span>{t("dashboard.executive.achieved")}<strong>{formatMoney(targetActual, locale, currency)}</strong></span><span>{t("dashboard.executive.target")}<strong>{formatMoney(targetTotal, locale, currency)}</strong></span></div>
                <div className="aps-exec-target-remaining">{t("dashboard.executive.remaining")} <strong>{formatMoney(Math.max(0, targetTotal - targetActual), locale, currency)}</strong></div>
              </>
            ) : (
              <EmptyState>{branchTargetsReliable && netSalesReliable ? t("dashboard.executive.noTargetsConfigured") : t("dashboard.executive.incompleteTargetData")}</EmptyState>
            )}
            <Link to="/targets" className="aps-exec-inline-link">{t("dashboard.executive.manageTargets")} {isArabic ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}</Link>
          </AppCard>
        )}

        {user?.role === "sales" && hasTargetsPermission && (
          <AppCard className="aps-exec-panel aps-exec-target-panel" padding="lg">
            <SectionHeading icon={Target} title={t("dashboard.executive.myPerformance")} description={t("dashboard.executive.myPerformanceDescription")} />
            {netSalesReliable && employeeTargetsReliable ? (
              <>
                {personalTargetProgress !== null ? (
                  <>
                    <div className="aps-exec-target-value"><strong>{formatNumber(personalTargetProgress, locale, 1)}%</strong><AppBadge color={personalTargetProgress >= 100 ? "success" : "primary"}>{personalTargetProgress >= 100 ? t("dashboard.executive.targetReached") : t("dashboard.executive.inProgress")}</AppBadge></div>
                    <div className="aps-exec-target-track"><span style={{ width: `${Math.min(100, Math.max(0, personalTargetProgress))}%` }} /></div>
                    <div className="aps-exec-target-meta"><span>{t("dashboard.executive.achieved")}<strong>{formatMoney(personalPerformance.netSales, locale, currency)}</strong></span><span>{t("dashboard.executive.target")}<strong>{formatMoney(personalPerformance.target, locale, currency)}</strong></span></div>
                  </>
                ) : <div className="aps-exec-personal-no-target">{t("dashboard.executive.noPersonalTarget")}</div>}
                <div className="aps-exec-personal-stats"><span>{t("dashboard.executive.invoices")}<strong>{formatNumber(personalPerformance.invoices, locale)}</strong></span><span>{t("dashboard.executive.averageInvoice")}<strong>{formatMoney(personalAverageInvoice, locale, currency)}</strong></span></div>
              </>
            ) : <EmptyState>{netSalesReliable ? t("dashboard.executive.incompleteTargetData") : t("dashboard.executive.incompleteSalesData")}</EmptyState>}
            <Link to="/targets" className="aps-exec-inline-link">{t("dashboard.executive.myTargetDetails")} {isArabic ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}</Link>
          </AppCard>
        )}
      </section>

      {canSeeBranchOverview && <section className="aps-exec-insight-grid aps-exec-insight-grid-wide">
        <AppCard className="aps-exec-panel aps-exec-branch-table-panel" padding="lg">
          <SectionHeading icon={Warehouse} title={t("dashboard.executive.branchComparison")} description={t("dashboard.executive.branchComparisonDescription")} />
          {netSalesReliable && branchComparisonRows.length ? (
            <div className="aps-exec-table-wrap">
              <table className="aps-exec-compare-table">
                <thead><tr><th>{t("dashboard.executive.branchName")}</th><th>{t("dashboard.executive.netSales")}</th><th>{t("dashboard.executive.averageInvoice")}</th><th>{t("dashboard.executive.returnRate")}</th><th>{t("dashboard.executive.peakHour")}</th><th>{t("dashboard.executive.totalDiscounts")}</th><th>{t("dashboard.executive.expenses")}</th></tr></thead>
                <tbody>
                  {branchComparisonRows.map((branch) => (
                    <tr key={branch.id}>
                      <td><strong>{branch.name}</strong><span className="aps-exec-table-bar"><i style={{ width: `${Math.max(1, Math.min(100, (branch.netSales / branchComparisonMax) * 100))}%` }} /></span></td>
                      <td>{formatMoney(branch.netSales, locale, currency)}</td>
                      <td>{formatMoney(branch.averageInvoice, locale, currency)}</td>
                      <td><span className={branch.returnRate >= 5 ? "is-warning-text" : ""}>{formatNumber(branch.returnRate, locale, 1)}%</span></td>
                      <td>{branch.peakHour}</td>
                      <td>{salesReliable ? formatMoney(branch.discountAmount, locale, currency) : "—"}<small>{formatNumber(branch.discountRate, locale, 1)}%</small></td>
                      <td>{sourceFailed("expenses") ? "—" : formatMoney(branch.expenseAmount, locale, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState>{netSalesReliable ? t("dashboard.executive.noBranchRows") : t("dashboard.executive.incompleteSalesData")}</EmptyState>}
        </AppCard>

        <AppCard className="aps-exec-panel aps-exec-hourly-panel" padding="lg">
          <SectionHeading icon={Clock3} title={t("dashboard.executive.hourlySales")} description={t("dashboard.executive.hourlySalesDescription")} />
          {salesReliable && currentModel.hourlyRows.some((row) => row.invoices > 0) ? (
            <>
              <div className="aps-exec-hourly-chart">
                {currentModel.hourlyRows.map((row) => (
                  <div className="aps-exec-hourly-column" key={row.hour} title={`${row.label}: ${formatMoney(row.sales, locale, currency)} · ${formatNumber(row.invoices, locale)} ${t("dashboard.executive.invoicesShort")}`}>
                    <span style={{ height: `${Math.max(3, (Number(row.sales) / hourlyMax) * 100)}%` }} />
                    {[0, 4, 8, 12, 16, 20].includes(row.hour) && <small>{String(row.clockHour ?? (row.hour + 3) % 24).padStart(2, "0")}</small>}
                  </div>
                ))}
              </div>
              <div className="aps-exec-hourly-summary">
                <span><small>{t("dashboard.executive.peakHour")}</small><strong>{currentModel.peakHour ? currentModel.peakHour.label : "—"}</strong></span>
                <span><small>{t("dashboard.executive.quietHour")}</small><strong>{currentModel.quietHour ? currentModel.quietHour.label : "—"}</strong></span>
              </div>
            </>
          ) : <EmptyState>{salesReliable ? t("dashboard.executive.noHourlyData") : t("dashboard.executive.incompleteSalesData")}</EmptyState>}
        </AppCard>
      </section>}

      <section className="aps-exec-secondary-grid">
        {canSeeBranchOverview && <AppCard className="aps-exec-panel" padding="lg">
          <SectionHeading icon={Warehouse} title={t("dashboard.executive.branchPerformance")} description={t("dashboard.executive.branchPerformanceDescription")} />
          {netSalesReliable && branchSort.length ? (
            <div className="aps-exec-ranking-list">
              {branchSort.map((branch, index) => (
                <div className="aps-exec-ranking-row" key={branch.id}>
                  <span className={`aps-exec-rank ${index === 0 ? "is-first" : ""}`}>{formatNumber(index + 1, locale)}</span>
                  <div className="aps-exec-ranking-main">
                    <div className="aps-exec-ranking-top"><strong>{branch.name}</strong><b>{formatMoney(branch.netSales, locale, currency)}</b></div>
                    <div className="aps-exec-progress-track"><span style={{ width: `${Math.max(1, Math.min(100, (branch.netSales / maxBranchSales) * 100))}%` }} /></div>
                    <div className="aps-exec-ranking-foot"><span>{formatNumber(branch.invoiceCount, locale)} {t("dashboard.executive.invoicesShort")}</span>{branch.achievement !== null ? <span>{t("dashboard.executive.targetAchievement")} {formatNumber(branch.achievement, locale, 1)}%</span> : <span>{t("dashboard.executive.noTarget")}</span>}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyState>{netSalesReliable ? t("dashboard.executive.noBranchRows") : t("dashboard.executive.incompleteSalesData")}</EmptyState>}
        </AppCard>}

        {showTeamPerformance && (
          <AppCard className="aps-exec-panel" padding="lg">
            <SectionHeading icon={Users} title={t("dashboard.executive.teamPerformance")} description={t("dashboard.executive.teamPerformanceDescription")} />
            {netSalesReliable && employeeSort.length ? (
              <div className="aps-exec-ranking-list">
                {employeeSort.map((employee, index) => (
                  <div className="aps-exec-ranking-row" key={employee.employeeId}>
                    <span className={`aps-exec-rank ${index === 0 ? "is-first" : ""}`}>{formatNumber(index + 1, locale)}</span>
                    <div className="aps-exec-ranking-main">
                      <div className="aps-exec-ranking-top"><strong>{employee.employeeName}</strong><b>{formatMoney(employee.netSales, locale, currency)}</b></div>
                      <div className="aps-exec-progress-track"><span style={{ width: `${Math.max(1, Math.min(100, (employee.netSales / maxEmployeeSales) * 100))}%` }} /></div>
                      <div className="aps-exec-ranking-foot"><span>{formatNumber(employee.invoiceCount, locale)} {t("dashboard.executive.invoicesShort")} · {t("dashboard.executive.averageInvoiceShort")}: {formatMoney(employee.averageInvoice, locale, currency)}</span><span>{employee.achievement !== null ? `${formatNumber(employee.achievement, locale, 1)}% ${t("dashboard.executive.achievedShort")}` : `${formatNumber(employee.returnAmount, locale)} ${t("dashboard.executive.refundsShort")}`}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : <EmptyState>{netSalesReliable ? t("dashboard.executive.noEmployees") : t("dashboard.executive.incompleteSalesData")}</EmptyState>}
          </AppCard>
        )}

        <AppCard className="aps-exec-panel" padding="lg">
          <SectionHeading icon={Package} title={t("dashboard.executive.topProducts")} description={t("dashboard.executive.topProductsDescription")} />
          {salesReliable && topProducts.length ? (
            <div className="aps-exec-product-list">
              {topProducts.map((product, index) => (
                <div className="aps-exec-product-row" key={product.name}>
                  <span className="aps-exec-product-rank">{formatNumber(index + 1, locale)}</span>
                  <div className="aps-exec-product-main"><strong>{product.name}</strong><div className="aps-exec-progress-track"><span style={{ width: `${Math.max(1, Math.min(100, (product.quantity / maxProductQty) * 100))}%` }} /></div></div>
                  <b>{formatNumber(product.quantity, locale, 1)} <small>{t("dashboard.executive.units")}</small></b>
                </div>
              ))}
            </div>
          ) : <EmptyState>{salesReliable ? t("dashboard.executive.noProducts") : t("dashboard.executive.incompleteSalesData")}</EmptyState>}
          {currentModel.oilTopRows.length > 0 && <div className="aps-exec-oil-summary"><span>{t("dashboard.executive.oilUsage")}</span><strong>{formatNumber(currentModel.oilTopRows[0].quantity, locale, 0)} {t("common.ml")}</strong><small>{currentModel.oilTopRows[0].name}</small></div>}
        </AppCard>
      </section>

      <section className="aps-exec-bottom-grid">
        {canSeeInventory && <AppCard className="aps-exec-panel" padding="lg">
          <SectionHeading icon={Warehouse} title={t("dashboard.executive.inventoryHealth")} description={t("dashboard.executive.inventoryHealthDescription")} />
          {inventoryReliable && <div className="aps-exec-inventory-summary">
            <div className="is-danger"><span><CircleAlert size={15} />{t("dashboard.executive.outOfStock")}</span><strong>{formatNumber(currentModel.inventoryHealth.out, locale)}</strong></div>
            <div className="is-warning"><span><Package size={15} />{t("dashboard.executive.lowStock")}</span><strong>{formatNumber(currentModel.inventoryHealth.low, locale)}</strong></div>
          </div>}
          {inventoryReliable && criticalItems.length ? (
            <div className="aps-exec-critical-list">
              {criticalItems.map((item) => (
                <div className="aps-exec-critical-row" key={item.id}>
                  <div><strong>{item.productName}</strong><small>{item.branchName}</small></div>
                  <span className={`aps-exec-critical-qty is-${item.severity}`}>{formatNumber(item.quantity, locale)} / {formatNumber(item.threshold, locale)}</span>
                </div>
              ))}
            </div>
          ) : <EmptyState>{inventoryReliable ? t("dashboard.executive.noCriticalStock") : t("dashboard.executive.incompleteInventoryData")}</EmptyState>}
          <Link to="/inventory" className="aps-exec-inline-link">{t("dashboard.executive.openInventory")} {isArabic ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}</Link>
        </AppCard>}

        {canSeeInventory && <AppCard className="aps-exec-panel aps-exec-reorder-panel" padding="lg">
          <SectionHeading icon={PackageSearch} title={t("dashboard.executive.reorderSuggestions")} description={t("dashboard.executive.reorderSuggestionsDescription")} />
          {inventoryReliable && reorderSuggestions.length ? (
            <div className="aps-exec-critical-list">
              {reorderSuggestions.map((item) => (
                <div className="aps-exec-critical-row" key={`${item.branchId}:${item.productId}`}>
                  <div><strong>{item.productName}</strong><small>{item.branchName} · {t("dashboard.executive.coverage")}: {formatNumber(item.coverageDays, locale, 1)} {t("dashboard.executive.days")}</small></div>
                  <span className="aps-exec-reorder-qty">+{formatNumber(item.recommendedQty, locale)} {item.unit}</span>
                </div>
              ))}
            </div>
          ) : <EmptyState>{inventoryReliable ? t("dashboard.executive.noReorderSuggestions") : t("dashboard.executive.incompleteInventoryData")}</EmptyState>}
          <p className="aps-exec-discount-note">{t("dashboard.executive.reorderDisclaimer")}</p>
        </AppCard>}

        {canSeeDailyClosings && (
          <AppCard className="aps-exec-panel aps-exec-closing-panel" padding="lg">
            <SectionHeading icon={ClipboardCheck} title={t("dashboard.executive.dailyClosingOverview")} description={t("dashboard.executive.dailyClosingOverviewDescription")} action={<Link to="/daily-closing-history" className="aps-exec-inline-link">{t("dashboard.executive.viewClosingHistory")}</Link>} />
            {!closingsReliable ? <EmptyState>{t("dashboard.executive.closingDataUnavailable")}</EmptyState> : dashboard.data.branches.length ? (
              <div className="aps-exec-closing-list">
                {dashboard.data.branches.map((branch) => {
                  const closing = todayClosingByBranch.get(branch.id);
                  const hasActivity = todayActivityBranchIds.has(branch.id);
                  const closingStatus = getDailyClosingStatus(closing);
                  const matched = closingStatus === "matched";
                  const needsReview = closingStatus === "difference";
                  return (
                    <div className="aps-exec-closing-row" key={branch.id}>
                      <span className="aps-exec-closing-state">{matched || closingStatus === "missing" && !hasActivity ? <CircleCheck size={16} /> : needsReview ? <AlertTriangle size={16} /> : <Clock3 size={16} />}</span>
                      <strong>{branch.name}</strong>
                      {closing ? <span className={`aps-exec-status-pill ${matched ? "is-success" : needsReview ? "is-danger" : "is-pending"}`}>{matched ? t("dashboard.executive.closingBalanced") : needsReview ? t("dashboard.executive.closingDifference") : t("dashboard.executive.closingReview")}</span> : <span className={`aps-exec-status-pill ${hasActivity ? "is-pending" : "is-success"}`}>{hasActivity ? t("dashboard.executive.closingNotRecorded") : t("dashboard.executive.closingNoActivity")}</span>}
                    </div>
                  );
                })}
              </div>
            ) : <EmptyState>{t("dashboard.executive.noBranchRows")}</EmptyState>}
            {closingsReliable && closingsRequiringReview.length > 0 && <p className="aps-exec-closing-warning">{t("dashboard.executive.alertClosingDifferenceDetail")}</p>}
          </AppCard>
        )}

        {canLoadOperationalRequests && (
          <AppCard className="aps-exec-panel aps-exec-approval-panel" padding="lg">
            <SectionHeading icon={ClipboardCheck} title={t("dashboard.executive.pendingApprovals")} description={t("dashboard.executive.pendingApprovalsDescription")} action={<Link to="/operations" className="aps-exec-inline-link">{t("dashboard.executive.openOperations")}</Link>} />
            <div className="aps-exec-approval-count"><strong>{formatNumber(actionableTransferRequests.length, locale)}</strong><span>{t("dashboard.executive.actionableRequests")}</span></div>
            {actionableTransferRequests.slice(0, 4).map((request) => (
              <div className="aps-exec-approval-row" key={request.id}>
                <span><strong>{request.fromBranchName || request.fromBranch || "—"}</strong><small>{request.toBranchName || request.toBranch || "—"}</small></span>
                <span>{formatDate(request.createdAt || request.requestedAt, locale)}</span>
              </div>
            ))}
            {!transferRequestState.loading && actionableTransferRequests.length === 0 && <p className="aps-exec-discount-note">{t("dashboard.executive.noPendingApprovals")}</p>}
            {transferRequestState.error && <p className="aps-exec-discount-note">{t("dashboard.executive.approvalsUnavailable")}</p>}
          </AppCard>
        )}

        <AppCard className="aps-exec-panel aps-exec-activity-panel" padding="lg">
          <SectionHeading icon={Clock3} title={t("dashboard.executive.recentActivity")} description={t("dashboard.executive.recentActivityDescription")} />
          {currentModel.activity.length ? (
            <div className="aps-exec-activity-list">
              {currentModel.activity.map((item) => (
                <div className="aps-exec-activity-row" key={item.id}>
                  <span className={`aps-exec-activity-icon is-${item.type}`}>
                    {item.type === "sale" ? <TrendingUp size={15} /> : item.type === "return" ? <RotateCcw size={15} /> : item.type === "expense" ? <Wallet size={15} /> : item.type === "purchase" ? <Package size={15} /> : <Activity size={15} />}
                  </span>
                  <div className="aps-exec-activity-copy"><strong>{item.title}</strong><small>{item.branch} · {formatDate(item.date, locale)}</small></div>
                  <b className={item.amount < 0 ? "is-negative" : item.amount > 0 ? "is-positive" : ""}>{item.amount ? formatMoney(Math.abs(item.amount), locale, currency) : "—"}</b>
                </div>
              ))}
            </div>
          ) : <EmptyState>{t("dashboard.executive.noActivity")}</EmptyState>}
        </AppCard>
      </section>

      <footer className="aps-exec-footer-note"><CheckCircle2 size={15} /><span>{t("dashboard.executive.accountingNote")}</span></footer>
    </div>
  );
}

export default Dashboard;
