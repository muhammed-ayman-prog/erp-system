import { formatInteger } from "../utils/numberFormat";
import { getReturnAmount } from "../utils/returnAmount.js";

import { volumeUnitLabel, pieceUnitLabel } from "../utils/localeLabels";
import { cloneElement, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Boxes,
  Building2,
  CalendarDays,
  Clock3,
  FileSpreadsheet,
  FileText,
  Package,
  RefreshCw,
  Receipt,
  Repeat2,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  collection,
  getDocs,
  orderBy,
  query,
  Timestamp,
  where,
} from "firebase/firestore";

import { db } from "../firebaseDb";
import { useTranslate } from "../useTranslate";
import { useAuth } from "../store/useAuth";
import { useApp } from "../store/useApp";
import { getEffectiveBranchId, ALL_ASSIGNED_BRANCHES } from "../utils/branchAccess";
import { getBranchScopedCollection, getBranchesForUser } from "../constants/branches";
import { exportReportBundleToExcel, exportReportBundleToPDF } from "../utils/exportReports";
import logo from "../assets/logo.png";
import { buildReportsModel, cairoDateKey, daysInRange, recordDateKey } from "../features/reports/utils/reportAnalytics";
import { getDailyClosingReportPaymentAmounts } from "../features/reports/utils/dailyClosingReportValues.mjs";
import AppPageHeader from "../components/ui/AppPageHeader";
import AppButton from "../components/ui/AppButton";
import AppCard from "../components/ui/AppCard";
import { getBusinessDayBounds } from "../utils/businessDay";
import { localizeNotificationError } from "../utils/notificationLocalization";
import DeferredChart from "../components/ui/DeferredChart";

const ReportsNetSalesChart = lazy(() => import("../components/charts/ReportsNetSalesChart"));
const ReportsHourlyChart = lazy(() => import("../components/charts/ReportsHourlyChart"));

const emptyData = {
  branches: [], sales: [], returns: [], exchanges: [], expenses: [], loans: [], bonuses: [], branchDailyTargets: [],
  purchases: [], stock: [], inventory: [], adjustments: [], transfers: [], dailyClosings: [],
  monthlyTargets: [], monthlyEmployeeTargets: [], products: [], logs: [], errors: [],
};

function getCurrentCairoMonthRange() {
  const today = cairoDateKey(new Date());
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

function getPreviousMonthRange() {
  const today = cairoDateKey(new Date());
  const date = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  date.setUTCDate(0);
  return getFullMonthRange(date.toISOString().slice(0, 7));
}

function getFullMonthRange(month) {
  if (!/^\d{4}-\d{2}$/.test(String(month || ""))) return getCurrentCairoMonthRange();
  const today = cairoDateKey(new Date());
  if (month === today.slice(0, 7)) return { from: `${month}-01`, to: today };
  const [year, monthNumber] = month.split("-").map(Number);
  const end = new Date(Date.UTC(year, monthNumber, 0, 12));
  return { from: `${month}-01`, to: end.toISOString().slice(0, 10) };
}

function money(value, lang) {
  return formatInteger(Number(value || 0), lang);
}

function number(value, lang) {
  return formatInteger(Number(value || 0), lang);
}

function percent(value, lang) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return `${number(value, lang, 1)}%`;
}

function growthLabel(value, lang) {
  if (value === null || value === undefined) return lang === "ar" ? "جديد" : "New";
  const formatted = `${value > 0 ? "+" : ""}${number(value, lang, 1)}%`;
  return formatted;
}

function asRows(snapshot) {
  return snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
}

async function loadScopedTransfers(user, effectiveBranch) {
  if (user?.role !== "owner") return [];
  const collectionRef = collection(db, "transfers");
  const branches = await getBranchesForUser(user);
  const allScope = effectiveBranch === "all" || effectiveBranch === ALL_ASSIGNED_BRANCHES;
  if (user.role === "owner" && allScope) return asRows(await getDocs(collectionRef));
  const branchIds = branches
    .filter((branch) => allScope || branch.id === effectiveBranch)
    .map((branch) => branch.id)
    .filter(Boolean);
  if (!branchIds.length) return [];
  const snapshots = await Promise.all(branchIds.flatMap((branchId) => [
    getDocs(query(collectionRef, where("fromBranch", "==", branchId))),
    getDocs(query(collectionRef, where("toBranch", "==", branchId))),
  ]));
  const unique = new Map();
  snapshots.forEach((snapshot) => snapshot.docs.forEach((document) => {
    unique.set(document.id, { id: document.id, ...document.data() });
  }));
  return [...unique.values()];
}

function getCairoDayStart(dateKey) {
  const bounds = getBusinessDayBounds(dateKey);
  if (!bounds) throw new Error(`Invalid Cairo business date: ${dateKey}`);
  return bounds.start;
}

function addOneDay(dateKey) {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function ReportTable({ columns, rows, emptyText, lang }) {
  const isArabic = lang === "ar";
  if (!rows?.length) return <div className="aps-owner-report-empty">{emptyText || (isArabic ? "لا توجد بيانات خلال الفترة المحددة." : "No data for the selected period.")}</div>;
  return (
    <div className="aps-owner-report-table-wrap">
      <table className="aps-owner-report-table">
        <thead><tr>{columns.map((column) => <th key={column.key} className={column.align || ""}>{column.title}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id || row.key || `${index}-${row.name || row.employeeName || row.productId || "row"}`}>
              {columns.map((column) => (
                <td key={column.key} className={column.align || ""}>
                  {column.render
                    ? column.render(row, index)
                    : typeof row[column.key] === "number" && Number.isFinite(row[column.key])
                      && !/(^id$|id$|code$|phone|mobile|barcode|sku|serial|invoice(?:number|no|code)$|account(?:number|no|code)$|date|time|year|month|zip|postal)/i.test(column.key)
                      ? formatInteger(row[column.key], lang)
                      : (row[column.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReportSection({ title, description, icon, children, action }) {
  return (
    <AppCard className="aps-owner-report-card" padding="lg">
      <div className="aps-owner-report-section-head">
        <div className="aps-owner-report-section-copy">
          <span className="aps-owner-report-section-icon">{icon}</span>
          <div><h3>{title}</h3>{description && <p>{description}</p>}</div>
        </div>
        {action}
      </div>
      {children}
    </AppCard>
  );
}

function MeasuredChart({ children, className = "", height = 270 }) {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;

    const updateWidth = (measuredWidth) => {
      const nextWidth = Math.max(0, Math.floor(measuredWidth || 0));
      if (nextWidth > 0) {
        setWidth((current) => (current === nextWidth ? current : nextWidth));
      }
    };

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver((entries) => {
        updateWidth(entries[0]?.contentRect?.width);
      });
      observer.observe(node);
      return () => observer.disconnect();
    }

    let frameId = window.requestAnimationFrame(() => {
      updateWidth(node.getBoundingClientRect().width);
    });
    const handleResize = () => {
      window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        updateWidth(node.getBoundingClientRect().width);
      });
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <div ref={containerRef} className={className} style={{ display: "block", width: "100%", minWidth: 0, height, minHeight: height }}>
      {width > 0 ? cloneElement(children, { width, height }) : null}
    </div>
  );
}

export default function Reports() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { selectedBranch } = useApp();
  const { t, lang } = useTranslate();
  const isArabic = lang === "ar";
  const label = (ar, en) => (isArabic ? ar : en);
  const effectiveBranch = getEffectiveBranchId(user, selectedBranch);
  const branchIdsKey = JSON.stringify(user?.branchIds || []);
  const scopeKey = `${user?.uid || ""}:${user?.role || ""}:${effectiveBranch}:${branchIdsKey}`;

  const [range, setRange] = useState(getCurrentCairoMonthRange);
  const [activeTab, setActiveTab] = useState("overview");
  const [reportData, setReportData] = useState(emptyData);
  const [loadedScope, setLoadedScope] = useState("");
  const [logsLoadState, setLogsLoadState] = useState({ key: "", error: "" });
  const [logsReloadKey, setLogsReloadKey] = useState(0);
  const logsQueryKey = `${scopeKey}:${range.from}:${range.to}:${logsReloadKey}`;
  const logsLoading = user?.role === "owner" && logsLoadState.key !== logsQueryKey;
  const logsLoadError = user?.role === "owner" && logsLoadState.key === logsQueryKey
    ? logsLoadState.error
    : "";

  useEffect(() => {
    let active = true;
    const loadScoped = (name) => getBranchScopedCollection({
      collectionRef: collection(db, name),
      user,
      selectedBranch: effectiveBranch,
    });

    const sources = [
      ["branches", async () => {
        const authorizedBranches = await getBranchesForUser(user);
        if (effectiveBranch === "all" || effectiveBranch === ALL_ASSIGNED_BRANCHES) return authorizedBranches;
        return authorizedBranches.filter((branch) => branch.id === effectiveBranch);
      }],
      ["sales", () => loadScoped("sales")],
      ["returns", () => loadScoped("returns")],
      ["exchanges", () => loadScoped("exchanges")],
      ["expenses", () => loadScoped("expenses")],
      ["loans", () => loadScoped("loans")],
      ["bonuses", () => loadScoped("bonuses")],
      ["branchDailyTargets", () => loadScoped("branchDailyTargets")],
      ["purchases", () => loadScoped("purchases")],
      ["stock", () => loadScoped("stock")],
      ["inventory", () => loadScoped("inventory")],
      ...(user?.role === "owner" ? [["adjustments", () => loadScoped("adjustments")]] : []),
      ...(user?.role === "owner" ? [["transfers", () => loadScopedTransfers(user, effectiveBranch)]] : []),
      ["dailyClosings", () => loadScoped("dailyClosings")],
      ["monthlyTargets", () => loadScoped("monthlyTargets")],
      ["monthlyEmployeeTargets", () => loadScoped("monthlyEmployeeTargets")],
      ["products", async () => asRows(await getDocs(collection(db, "products")))],
    ];

    const loadAll = async () => {
      const results = await Promise.all(sources.map(async ([key, loader]) => {
        try {
          return { key, value: await loader(), error: null };
        } catch (error) {
          console.error(`Reports: failed to load ${key}`, error);
          return { key, value: [], error: { source: key, message: error?.message || "Read failed" } };
        }
      }));
      if (!active) return;
      const nextData = { ...emptyData };
      const errors = [];
      results.forEach(({ key, value, error }) => {
        nextData[key] = value || [];
        if (error) errors.push(error);
      });
      nextData.errors = errors;
      setReportData((previous) => ({
        ...nextData,
        logs: user?.role === "owner" ? (previous.logs || []) : [],
      }));
      setLoadedScope(scopeKey);
    };

    loadAll();
    return () => { active = false; };
  }, [scopeKey, effectiveBranch, user]);

  useEffect(() => {
    if (user?.role !== "owner") return undefined;

    let active = true;

    const filters = [
      where("createdAt", ">=", Timestamp.fromDate(getCairoDayStart(range.from))),
      where("createdAt", "<", Timestamp.fromDate(getCairoDayStart(addOneDay(range.to)))),
    ];
    if (effectiveBranch !== "all" && effectiveBranch !== ALL_ASSIGNED_BRANCHES) {
      filters.push(where("branchId", "==", effectiveBranch));
    }

    const logsQuery = query(
      collection(db, "logs"),
      ...filters,
      orderBy("createdAt", "desc")
    );

    getDocs(logsQuery)
      .then((snapshot) => {
        if (active) {
          setReportData((previous) => ({ ...previous, logs: asRows(snapshot) }));
          setLogsLoadState({ key: logsQueryKey, error: "" });
        }
      })
      .catch((error) => {
        console.error("Reports: failed to load scoped audit logs", error);
        if (active) {
          setLogsLoadState({
            key: logsQueryKey,
            error: error || new Error("Unable to load audit logs"),
          });
          setReportData((previous) => ({ ...previous, logs: [] }));
        }
      })

    return () => {
      active = false;
    };
  }, [scopeKey, effectiveBranch, user?.role, range.from, range.to, logsReloadKey, logsQueryKey]);

  const loading = loadedScope !== scopeKey;
  const model = useMemo(
    () => buildReportsModel(reportData, range),
    [reportData, range]
  );
  const consumptionLoadErrors = (reportData.errors || []).filter((error) =>
    ["stock", "products"].includes(error.source)
  );

  const currencyLabel = label("ج.م", "EGP");
  const branchScopeLabel = effectiveBranch === "all" || effectiveBranch === ALL_ASSIGNED_BRANCHES
    ? label("كل الفروع المصرح بها", "All accessible branches")
    : (reportData.branches.find((branch) => branch.id === effectiveBranch)?.name || label("الفرع المحدد", "Selected branch"));
  const periodDays = daysInRange(range.from, range.to);

  const setThisMonth = () => setRange(getCurrentCairoMonthRange());
  const setLastMonth = () => setRange(getPreviousMonthRange());
  const handleMonthChange = (month) => {
    if (month) setRange(getFullMonthRange(month));
  };

  const branchColumns = [
    { key: "rank", title: label("الترتيب", "Rank"), render: (_row, index) => number(index + 1, lang) },
    { key: "name", title: label("الفرع", "Branch") },
    { key: "grossSales", title: label("المبيعات العادية", "Ordinary sales"), align: "end", render: (row) => `${money(row.grossSales, lang)} ${currencyLabel}` },
    { key: "returnAmount", title: label("المرتجعات العادية", "Ordinary returns"), align: "end", render: (row) => money(row.returnAmount, lang) },
    { key: "exchangeNetSales", title: label("صافي فرق الاستبدال", "Net exchange difference"), align: "end", render: (row) => money(row.exchangeNetSales, lang) },
    { key: "netSales", title: label("صافي المبيعات", "Net sales"), align: "end", render: (row) => `${money(row.netSales, lang)} ${currencyLabel}` },
    { key: "expenseAmount", title: label("المصروفات", "Expenses"), align: "end", render: (row) => money(row.expenseAmount, lang) },
    { key: "invoiceCount", title: label("عدد الفواتير", "Invoices"), align: "end", render: (row) => number(row.invoiceCount, lang) },
    { key: "averageInvoice", title: label("متوسط الفاتورة", "Average invoice"), align: "end", render: (row) => money(row.averageInvoice, lang) },
    { key: "targetAmount", title: label("التارجت", "Target"), align: "end", render: (row) => row.targetAmount ? money(row.targetAmount, lang) : "—" },
    { key: "achievement", title: label("تحقيق التارجت", "Target achieved"), align: "end", render: (row) => <span className={`aps-owner-report-percent ${row.achievement >= 100 ? "is-positive" : ""}`}>{percent(row.achievement, lang)}</span> },
  ];
  const employeeColumns = [
    { key: "employeeName", title: label("الموظف", "Employee") },
    { key: "branches", title: label("الفرع", "Branch") },
    { key: "grossSales", title: label("المبيعات العادية", "Ordinary sales"), align: "end", render: (row) => money(row.grossSales, lang) },
    { key: "returnAmount", title: label("المرتجعات العادية", "Ordinary returns"), align: "end", render: (row) => money(row.returnAmount, lang) },
    { key: "exchangeNetSales", title: label("صافي فرق الاستبدال", "Net exchange difference"), align: "end", render: (row) => money(row.exchangeNetSales, lang) },
    { key: "netSales", title: label("صافي المبيعات", "Net sales"), align: "end", render: (row) => `${money(row.netSales, lang)} ${currencyLabel}` },
    { key: "invoiceCount", title: label("الفواتير", "Invoices"), align: "end", render: (row) => number(row.invoiceCount, lang) },
    { key: "averageInvoice", title: label("متوسط الفاتورة", "Average invoice"), align: "end", render: (row) => money(row.averageInvoice, lang) },
    { key: "averageInvoiceGrowth", title: label("نمو متوسط الفاتورة", "Average invoice growth"), align: "end", render: (row) => growthLabel(row.averageInvoiceGrowth, lang) },
    { key: "achievement", title: label("تحقيق التارجت", "Target achieved"), align: "end", render: (row) => percent(row.achievement, lang) },
  ];
  const paymentMethodColumns = [
    { key: "method", title: label("طريقة الدفع", "Payment method") },
    { key: "ordinarySales", title: label("مبيعات عادية", "Ordinary sales"), align: "end", render: (row) => money(row.ordinarySales, lang) },
    { key: "exchangeCollected", title: label("فرق استبدال محصّل", "Exchange collected"), align: "end", render: (row) => money(row.exchangeCollected, lang) },
    { key: "exchangeRefunded", title: label("فرق استبدال مردود", "Exchange refunded"), align: "end", render: (row) => money(row.exchangeRefunded, lang) },
    { key: "ordinaryRefunds", title: label("مرتجعات عادية", "Ordinary refunds"), align: "end", render: (row) => money(row.ordinaryRefunds, lang) },
    { key: "totalCollected", title: label("إجمالي التحصيل", "Total collected"), align: "end", render: (row) => money(row.totalCollected, lang) },
    { key: "totalRefunded", title: label("إجمالي المردود", "Total refunded"), align: "end", render: (row) => money(row.totalRefunded, lang) },
    { key: "net", title: label("الصافي", "Net"), align: "end", render: (row) => money(row.net, lang) },
  ];
  const paymentMethodRows = model.paymentSummary.rows.map((row) => ({
    ...row,
    method: row.key === "cash" ? label("كاش", "Cash") : row.key === "visa" ? label("فيزا", "Visa") : label("إنستاباي", "InstaPay"),
  }));

  const growthColumns = [
    { key: "name", title: label("الفرع", "Branch") },
    { key: "netSales", title: label("المبيعات الحالية", "Current net sales"), align: "end", render: (row) => money(row.netSales, lang) },
    { key: "previousNetSales", title: label("الفترة السابقة", "Previous period"), align: "end", render: (row) => money(row.previousNetSales, lang) },
    { key: "growth", title: label("نمو المبيعات", "Sales growth"), align: "end", render: (row) => growthLabel(row.growth, lang) },
    { key: "invoiceCount", title: label("الفواتير الحالية", "Current invoices"), align: "end", render: (row) => number(row.invoiceCount, lang) },
    { key: "invoiceGrowth", title: label("نمو الفواتير", "Invoice growth"), align: "end", render: (row) => growthLabel(row.invoiceGrowth, lang) },
    { key: "averageInvoice", title: label("متوسط الفاتورة الحالي", "Current average invoice"), align: "end", render: (row) => money(row.averageInvoice, lang) },
    { key: "previousAverageInvoice", title: label("متوسط الفترة السابقة", "Previous average invoice"), align: "end", render: (row) => money(row.previousAverageInvoice, lang) },
    { key: "averageInvoiceGrowth", title: label("نمو متوسط الفاتورة", "Average invoice growth"), align: "end", render: (row) => growthLabel(row.averageInvoiceGrowth, lang) },
  ];
  const simpleUsageColumns = [
    { key: "branchName", title: label("الفرع", "Branch") },
    { key: "productName", title: label("المنتج", "Product") },
    { key: "outQuantity", title: label("الكمية الخارجة", "Issued quantity"), align: "end", render: (row) => `${number(row.outQuantity, lang)} ${row.unit}` },
    { key: "returnedQuantity", title: label("مرتجع نفس الصنف", "Same item returned"), align: "end", render: (row) => `${number(row.returnedQuantity, lang)} ${row.unit}` },
    { key: "quantity", title: label("صافي الاستخدام", "Net usage"), align: "end", render: (row) => `${number(row.quantity, lang)} ${row.unit}` },
  ];
  const containerUsageColumns = [
    { key: "branchName", title: label("الفرع", "Branch") },
    { key: "productName", title: label("العبوة", "Container") },
    { key: "outQuantity", title: label("العبوات المباعة", "Containers sold"), align: "end", render: (row) => `${number(row.outQuantity, lang)} ${row.unit}` },
    { key: "quantity", title: label("إجمالي العبوات المستخدمة", "Total containers used"), align: "end", render: (row) => `${number(row.quantity, lang)} ${row.unit}` },
  ];

  const consumptionOilDetailColumns = [
    { key: "branchName", title: label("الفرع", "Branch") },
    { key: "productName", title: label("الزيت", "Oil") },
    { key: "category", title: label("التصنيف", "Category") },
    { key: "salesOut", title: label("الكمية المباعة", "Sold quantity"), align: "end", render: (row) => number(row.salesOut, lang) },
    { key: "returnedToStock", title: label("مرتجع زيت خام", "Raw oil returned"), align: "end", render: (row) => number(row.returnedToStock, lang) },
    { key: "wasteOut", title: label("هالك الزيت", "Oil waste"), align: "end", render: (row) => number(row.wasteOut, lang) },
    { key: "operationalConsumption", title: label("إجمالي الزيت المستخدم", "Total oil used"), align: "end", render: (row) => <strong>{number(row.operationalConsumption, lang)} ML</strong> },
  ];
  const consumptionContainerDetailColumns = [
    { key: "branchName", title: label("الفرع", "Branch") },
    { key: "productName", title: label("العبوة", "Container") },
    { key: "containerType", title: label("النوع", "Type") },
    { key: "salesOut", title: label("الكمية المباعة", "Sold quantity"), align: "end", render: (row) => number(row.salesOut, lang) },
    { key: "wasteOut", title: label("هالك العبوات", "Container waste"), align: "end", render: (row) => number(row.wasteOut, lang) },
    { key: "operationalConsumption", title: label("إجمالي العبوات المستخدمة", "Total containers used"), align: "end", render: (row) => <strong>{number(row.operationalConsumption, lang)} PCS</strong> },
  ];
  const consumptionOilSummaryColumns = [
    { key: "name", title: label("تصنيف الزيت", "Oil category") },
    { key: "productCount", title: label("عدد الزيوت", "Oil items"), align: "end", render: (row) => number(row.productCount, lang) },
    { key: "branchCount", title: label("عدد الفروع", "Branches"), align: "end", render: (row) => number(row.branchCount, lang) },
    { key: "salesOut", title: label("مباع (مل)", "Sold (ML)"), align: "end", render: (row) => number(row.salesOut, lang) },
    { key: "returnedToStock", title: label("مرتجع زيت خام (مل)", "Raw oil returned (ML)"), align: "end", render: (row) => number(row.returnedToStock, lang) },
    { key: "wasteOut", title: label("هالك (مل)", "Waste (ML)"), align: "end", render: (row) => number(row.wasteOut, lang) },
    { key: "operationalConsumption", title: label("إجمالي الاستخدام (مل)", "Total used (ML)"), align: "end", render: (row) => <strong>{number(row.operationalConsumption, lang)}</strong> },
  ];
  const consumptionOilProductColumns = [
    { key: "name", title: label("اسم الزيت", "Oil") },
    { key: "category", title: label("التصنيف", "Category") },
    { key: "branchCount", title: label("عدد الفروع", "Branches"), align: "end", render: (row) => number(row.branchCount, lang) },
    { key: "salesOut", title: label("مباع (مل)", "Sold (ML)"), align: "end", render: (row) => number(row.salesOut, lang) },
    { key: "returnedToStock", title: label("مرتجع زيت خام (مل)", "Raw oil returned (ML)"), align: "end", render: (row) => number(row.returnedToStock, lang) },
    { key: "wasteOut", title: label("هالك (مل)", "Waste (ML)"), align: "end", render: (row) => number(row.wasteOut, lang) },
    { key: "operationalConsumption", title: label("إجمالي الاستخدام (مل)", "Total used (ML)"), align: "end", render: (row) => <strong>{number(row.operationalConsumption, lang)}</strong> },
  ];
  const consumptionContainerSummaryColumns = [
    { key: "name", title: label("نوع / مقاس العبوة", "Container type / size") },
    { key: "branchCount", title: label("عدد الفروع", "Branches"), align: "end", render: (row) => number(row.branchCount, lang) },
    { key: "salesOut", title: label("مباع (قطعة)", "Sold (PCS)"), align: "end", render: (row) => number(row.salesOut, lang) },
    { key: "wasteOut", title: label("هالك (قطعة)", "Waste (PCS)"), align: "end", render: (row) => number(row.wasteOut, lang) },
    { key: "operationalConsumption", title: label("إجمالي الاستخدام (قطعة)", "Total used (PCS)"), align: "end", render: (row) => <strong>{number(row.operationalConsumption, lang)}</strong> },
  ];

  const localizeStatus = (value) => {
    const key = String(value || "").toLowerCase();
    const labels = {
      completed: label("مكتملة", "Completed"),
      complete: label("مكتمل", "Complete"),
      cancelled: label("ملغاة", "Cancelled"),
      canceled: label("ملغاة", "Canceled"),
      pending: label("قيد الانتظار", "Pending"),
      approved: label("تمت الموافقة", "Approved"),
      rejected: label("مرفوض", "Rejected"),
      active: label("نشط", "Active"),
      inactive: label("غير نشط", "Inactive"),
      closed: label("مقفولة", "Closed"),
      reopened: label("أعيد فتحها", "Reopened"),
      matched: label("مطابق", "Matched"),
      over: label("زيادة", "Over"),
      shortage: label("عجز", "Shortage"),
      success: label("ناجح", "Success"),
      error: label("فشل", "Error"),
      failed: label("فشل", "Failed"),
    };
    return labels[key] || value || "—";
  };
  const localizeLogValue = (value, section) => {
    if (!value) return "—";
    const key = `logs.${section}.${value}`;
    const translated = t(key);
    return translated === key || translated === "نص غير مترجم" ? value : translated;
  };

  const resolveBonusBranchName = (row) => {
    const branch = reportData.branches.find((item) => String(item.id) === String(row?.branchId));
    const storedName = String(row?.branchName || "").trim();
    return branch?.name || (storedName && !/^\d+$/.test(storedName) ? storedName : "—");
  };

  const recordRows = {
    sales: model.records.sales.map((row) => ({ id: row.id, invoice: row.invoiceNumber || row.id, date: recordDateKey(row, ["businessDate", "saleDate", "createdAt"]) || "—", branch: row.branchName || "—", employee: row.employeeName || "—", total: invoiceAmountSafe(row), status: localizeStatus(row.status) })),
    returns: model.records.returns.map((row) => ({ id: row.id, invoice: row.invoiceId || row.invoiceDocId || "—", date: recordDateKey(row, ["refundDate", "createdAt"]) || "—", branch: row.branchName || "—", employee: row.employeeName || "—", amount: getReturnAmount(row), quantity: Number(row.quantity || 0) })),
    exchanges: model.records.exchanges.map((row) => ({
      id: row.exchangeId,
      date: recordDateKey(row, ["businessDate", "createdAt"]) || "—",
      branch: row.branchName || "—",
      employee: row.employeeName || "—",
      sourceInvoice: row.sourceInvoiceNumber || row.sourceInvoiceId || "—",
      replacementInvoice: row.replacementInvoiceNumber || row.replacementInvoiceId || "—",
      returnedCredit: row.returnCredit,
      replacementValue: row.replacementValue,
      netDifference: row.netAmount,
      settlementMethod: row.settlementMethod || "cash",
      cashCollected: row.cashIn,
      cashRefunded: row.cashOut,
      cashCollectedByMethod: row.cashInByMethod,
      cashRefundedByMethod: row.cashOutByMethod,
    })),
    expenses: model.records.expenses.map((row) => ({ id: row.id, date: recordDateKey(row, ["businessDate", "createdAt"]) || "—", branch: row.branchName || "—", category: row.category || "—", note: row.note || "", amount: Number(row.amount || 0) })),
    purchases: model.records.purchaseDetails,
    waste: model.records.waste.map((row) => ({ id: row.id, date: recordDateKey(row, ["createdAt"]) || "—", branch: row.branchName || "—", product: row.productName || row.productId || "—", quantity: Number(row.quantity || 0), reason: row.wasteType || "—" })),
    adjustments: model.records.adjustments.map((row) => ({ id: row.id, date: recordDateKey(row, ["createdAt"]) || "—", branch: row.branchName || "—", product: row.productName || row.productId || "—", type: row.adjustType || "—", quantity: Number(row.qty || 0), reason: row.reason || "" })),
    closings: model.records.dailyClosings.map((row) => {
      const amounts = getDailyClosingReportPaymentAmounts(row);
      return {
        id: row.id,
        date: recordDateKey(row, ["businessDate", "date", "createdAt"]) || "—",
        branch: row.branchName || "—",
        cash: amounts.cash,
        visa: amounts.visa,
        instapay: amounts.instapay,
        status: localizeStatus(row.status),
      };
    }),
    logs: model.records.logs.map((row) => ({ id: row.id, date: recordDateKey(row, ["createdAt"]) || "—", action: localizeLogValue(row.action, "logActions"), module: localizeLogValue(row.module, "modules"), by: row.performedByName || "—", branch: row.branchName || "—", status: localizeStatus(row.status) })),
  };

  const buildExportSheets = () => [
    { sheet: label("ملخص", "Summary"), data: [{ from: range.from, to: range.to, ordinarySales: model.summary.grossSales, totalSales: model.summary.totalSales, returns: model.summary.returns, exchangeCount: model.summary.exchangeCount, exchangeNetSales: model.summary.exchangeNetSales, exchangeCashIn: model.summary.exchangeCashIn, exchangeCashOut: model.summary.exchangeCashOut, netSales: model.summary.netSales, expenses: model.summary.expenses, bonuses: model.summary.bonuses, employeeBonuses: model.summary.employeeBonuses, branchDailyBonuses: model.summary.branchDailyBonuses, invoices: model.summary.invoices, averageInvoice: model.summary.averageInvoice, days: periodDays }] },
    { sheet: label("الاستبدالات", "Exchanges"), data: recordRows.exchanges },
    { sheet: label("طرق الدفع", "Payment_Methods"), data: paymentMethodRows },
    { sheet: label("أداء_الفروع", "Branch_Performance"), data: model.branchRows },
    { sheet: label("نمو_الفروع", "Branch_Growth"), data: model.branchRows.map((row) => ({ name: row.name, grossSales: row.grossSales, returns: row.returnAmount, expenses: row.expenseAmount, exchangeNetSales: row.exchangeNetSales, currentNetSales: row.netSales, previousNetSales: row.previousNetSales, salesGrowth: row.growth, invoiceCount: row.invoiceCount, previousInvoiceCount: row.previousInvoiceCount, invoiceGrowth: row.invoiceGrowth })) },
    { sheet: label("الموظفون", "Employees"), data: model.employeeRows },
    { sheet: label("نمو_الموظفين", "Employee_Growth"), data: model.employeeRows.map((row) => ({ employeeName: row.employeeName, branches: row.branches, grossSales: row.grossSales, returns: row.returnAmount, exchangeNetSales: row.exchangeNetSales, currentNetSales: row.netSales, previousNetSales: row.previousNetSales, growth: row.growth, invoiceCount: row.invoiceCount, invoiceGrowth: row.invoiceGrowth, averageInvoice: row.averageInvoice })) },
    { sheet: label("ساعات_الذروة", "Peak_Hours"), data: model.hourlyRows },
    { sheet: label("ذروة_الفروع", "Branch_Peak_Hours"), data: model.branchHourlyRows },
    { sheet: label("أكثر_الزيوت_مبيعًا", "Oil_Top_Selling"), data: model.oilTopRows },
    { sheet: label("أقل_الزيوت_مبيعًا", "Oil_Low_Selling"), data: model.oilLowRows },
    { sheet: label("استهلاك_العبوات", "Container_Usage"), data: model.containerTopRows.map((row) => ({ productId: row.productId, productName: row.productName, outQuantity: Math.round(Number(row.outQuantity) || 0), quantity: Math.round(Number(row.quantity) || 0), unit: row.unit })) },
    { sheet: label("استهلاك_العبوات_بالفروع", "Container_Usage_By_Branch"), data: model.containerUsage.map((row) => ({ branchName: row.branchName, productId: row.productId, productName: row.productName, outQuantity: Math.round(Number(row.outQuantity) || 0), quantity: Math.round(Number(row.quantity) || 0), unit: row.unit })) },
    { sheet: label("تغطية_المخزون", "Stock_Coverage"), data: model.coverageRows },
    { sheet: label("استهلاك_الزيوت", "Oil_Consumption"), data: model.oilUsage },
    ...(user?.role === "owner" ? [
      { sheet: label("ملخص_استهلاك_الزيوت", "Oil_Consumption_Summary"), data: [
        { name: label("إجمالي كل الزيوت", "ALL OILS"), ...model.inventoryConsumption.oilSummary },
        ...model.inventoryConsumption.oilCategoryRows,
      ].map((row) => ({
        name: row.name, products: row.productCount, branches: row.branchCount,
        soldML: Math.round(Number(row.salesOut) || 0), rawOilReturnedML: Math.round(Number(row.returnedToStock) || 0),
        wasteML: Math.round(Number(row.wasteOut) || 0), totalUsedML: Math.round(Number(row.operationalConsumption) || 0),
      })) },
      { sheet: label("ملخص_استهلاك_الكونتينرز", "Container_Consumption_Summary"), data: [
        { name: label("إجمالي كل الكونتينرز", "ALL CONTAINERS"), ...model.inventoryConsumption.containerSummary },
      ].map((row) => ({
        name: row.name, branches: row.branchCount,
        soldPCS: Math.round(Number(row.salesOut) || 0),
        wastePCS: Math.round(Number(row.wasteOut) || 0),
        totalUsedPCS: Math.round(Number(row.operationalConsumption) || 0),
      })) },
      { sheet: label("استهلاك_كل_زيت", "Oil_Consumption_By_Product"), data: model.inventoryConsumption.oilProductRows.map((row) => ({
        oil: row.name, category: row.category, branches: row.branchCount,
        soldML: Math.round(Number(row.salesOut) || 0), rawOilReturnedML: Math.round(Number(row.returnedToStock) || 0),
        wasteML: Math.round(Number(row.wasteOut) || 0), totalUsedML: Math.round(Number(row.operationalConsumption) || 0),
      })) },
      { sheet: label("تفاصيل_استهلاك_الزيوت", "Oil_Consumption_Details"), data: model.inventoryConsumption.oilRows.map((row) => ({
        branch: row.branchName, oil: row.productName, category: row.category,
        soldML: Math.round(Number(row.salesOut) || 0), rawOilReturnedML: Math.round(Number(row.returnedToStock) || 0),
        wasteML: Math.round(Number(row.wasteOut) || 0), totalUsedML: Math.round(Number(row.operationalConsumption) || 0),
      })) },
      { sheet: label("استهلاك_كل_كونتينر", "Container_Use_By_Product"), data: model.inventoryConsumption.containerProductRows.map((row) => ({
        container: row.name, type: row.category, branches: row.branchCount,
        soldPCS: Math.round(Number(row.salesOut) || 0), wastePCS: Math.round(Number(row.wasteOut) || 0),
        totalUsedPCS: Math.round(Number(row.operationalConsumption) || 0),
      })) },
      { sheet: label("تفاصيل_استهلاك_العبوات", "Container_Consumption_Details"), data: model.inventoryConsumption.containerRows.map((row) => ({
        branch: row.branchName, container: row.productName, type: row.containerType,
        soldPCS: Math.round(Number(row.salesOut) || 0), wastePCS: Math.round(Number(row.wasteOut) || 0),
        totalUsedPCS: Math.round(Number(row.operationalConsumption) || 0),
      })) },
    ] : []),
    { sheet: label("فواتير_المبيعات", "Sales_Invoices"), data: recordRows.sales },
    { sheet: label("المرتجعات", "Returns"), data: recordRows.returns },
    { sheet: label("المصروفات", "Expenses"), data: recordRows.expenses },
    { sheet: label("السلف", "Loans"), data: model.records.loans },
    {
      sheet: label("الحوافز", "Bonuses"),
      data: model.records.bonuses.map((row) => ({
        type: row.bonusType === "branch_daily"
          ? label("حافز الفرع اليومي", "Branch daily bonus")
          : label("حافز موظف", "Employee bonus"),
        date: recordDateKey(row, ["businessDate", "createdAt"]) || "—",
        branch: resolveBonusBranchName(row),
        employee: row.bonusType === "branch_daily" ? "—" : (row.employeeName || "—"),
        amount: Number(row.amount || 0),
        note: row.note || "",
      })),
    },
    { sheet: label("المشتريات", "Purchases"), data: recordRows.purchases },
    { sheet: label("حركات_المخزون", "Stock_Movements"), data: model.records.stock },
    { sheet: label("الهالك", "Waste"), data: recordRows.waste },
    { sheet: label("التسويات", "Adjustments"), data: recordRows.adjustments },
    { sheet: label("التقفيلات_اليومية", "Daily_Closings"), data: recordRows.closings },
    ...(user?.role === "owner" ? [{ sheet: label("سجل_النظام", "Audit_Logs"), data: recordRows.logs }] : []),
  ];

  const handleExcel = async () => {
    try {
      await exportReportBundleToExcel(buildExportSheets(), `APS_Report_${range.from}_${range.to}`);
    } catch (error) {
      console.error("Reports Excel export failed:", error);
    }
  };
  const handlePDF = async () => {
    const sections = [
      { title: label("ملخص وسائل الدفع وتسويات الاستبدال", "Payment methods and exchange settlements"), data: paymentMethodRows.map((row) => ({ method: row.method, ordinarySales: money(row.ordinarySales, lang), exchangeCollected: money(row.exchangeCollected, lang), exchangeRefunded: money(row.exchangeRefunded, lang), ordinaryRefunds: money(row.ordinaryRefunds, lang), totalCollected: money(row.totalCollected, lang), totalRefunded: money(row.totalRefunded, lang), net: money(row.net, lang) })) },
      { title: label("أداء الفروع وتحقيق التارجت", "Branch performance & target achievement"), data: model.branchRows.map((row, index) => ({ rank: index + 1, branch: row.name, grossSales: money(row.grossSales, lang), returns: money(row.returnAmount, lang), netSales: money(row.netSales, lang), expenses: money(row.expenseAmount, lang), target: money(row.targetAmount, lang), achievement: percent(row.achievement, lang), invoices: row.invoiceCount, averageInvoice: money(row.averageInvoice, lang) })) },
      { title: label("نمو المبيعات والفواتير حسب الفرع", "Branch sales and invoice growth"), data: branchGrowthRows.map((row) => ({ branch: row.name, currentNetSales: money(row.netSales, lang), previousNetSales: money(row.previousNetSales, lang), salesGrowth: growthLabel(row.growth, lang), currentInvoices: row.invoiceCount, previousInvoices: row.previousInvoiceCount, invoiceGrowth: growthLabel(row.invoiceGrowth, lang), averageInvoice: money(row.averageInvoice, lang), averageInvoiceGrowth: growthLabel(row.averageInvoiceGrowth, lang) })) },
      { title: label("أداء الموظفين", "Employee performance"), data: model.employeeRows.map((row) => ({ employee: row.employeeName, branch: row.branches, grossSales: money(row.grossSales, lang), returns: money(row.returnAmount, lang), netSales: money(row.netSales, lang), invoices: row.invoiceCount, averageInvoice: money(row.averageInvoice, lang), target: money(row.targetAmount, lang), achievement: percent(row.achievement, lang) })) },
      { title: label("نمو المبيعات والفواتير لكل سيلز", "Salesperson sales and invoice growth"), data: employeeGrowthRows.map((row) => ({ employee: row.employeeName, branches: row.branches, currentNetSales: money(row.netSales, lang), previousNetSales: money(row.previousNetSales, lang), salesGrowth: growthLabel(row.growth, lang), currentInvoices: row.invoiceCount, previousInvoices: row.previousInvoiceCount, invoiceGrowth: growthLabel(row.invoiceGrowth, lang), averageInvoice: money(row.averageInvoice, lang), averageInvoiceGrowth: growthLabel(row.averageInvoiceGrowth, lang) })) },
      { title: label("ساعات البيع على مستوى الشركة", "Company sales by hour"), data: model.hourlyRows.filter((row) => row.invoices > 0).map((row) => ({ hour: row.label, invoices: row.invoices, sales: money(row.sales, lang) })) },
      { title: label("ذروة البيع وأقل ساعة نشطة لكل فرع", "Peak and quietest active hour by branch"), data: model.branchHourlyRows.map((row) => ({ branch: row.branchName, peakHour: row.peakHour, peakSales: money(row.peakSales, lang), quietHour: row.quietHour, quietSales: money(row.quietSales, lang), invoices: row.invoiceCount })) },
      { title: label("الزيوت الأكثر استخدامًا", "Highest oil usage"), data: model.oilTopRows.map((row, index) => ({ rank: index + 1, oil: row.name, category: row.category, quantityML: number(row.quantity, lang) })) },
      { title: label("الزيوت الأقل استخدامًا", "Lowest oil usage"), data: model.oilLowRows.map((row, index) => ({ rank: index + 1, oil: row.name, category: row.category, quantityML: number(row.quantity, lang) })) },
      { title: label("ترتيب الكونتينرز من الأكثر للأقل", "Container usage ranking"), data: model.containerTopRows.map((row, index) => ({ rank: index + 1, container: row.productName, sold: number(row.outQuantity, lang), totalUsed: number(row.quantity, lang) })) },
      { title: label("تفاصيل استهلاك الزيوت حسب الفرع", "Oil consumption by branch"), data: model.oilUsage.map((row) => ({ branch: row.branchName, oil: row.productName, sold: number(row.outQuantity, lang), returned: number(row.returnedQuantity, lang), netUsage: number(row.quantity, lang), unit: row.unit })) },
      { title: label("تفاصيل استهلاك الكونتينرز حسب الفرع", "Container consumption by branch"), data: model.containerUsage.map((row) => ({ branch: row.branchName, container: row.productName, sold: number(row.outQuantity, lang), totalUsed: number(row.quantity, lang), unit: row.unit })) },
      ...(user?.role === "owner" ? [
      { title: label("إجمالي استهلاك كل الزيوت", "Total oil consumption"), data: [{ soldML: number(model.inventoryConsumption.oilSummary.salesOut, lang), rawOilReturnedML: number(model.inventoryConsumption.oilSummary.returnedToStock, lang), wasteML: number(model.inventoryConsumption.oilSummary.wasteOut, lang), totalUsedML: number(model.inventoryConsumption.oilSummary.operationalConsumption, lang) }] },
      { title: label("ملخص استهلاك الزيوت حسب التصنيف", "Oil consumption by category"), data: model.inventoryConsumption.oilCategoryRows.map((row) => ({ category: row.name, products: row.productCount, branches: row.branchCount, soldML: number(row.salesOut, lang), rawOilReturnedML: number(row.returnedToStock, lang), wasteML: number(row.wasteOut, lang), totalUsedML: number(row.operationalConsumption, lang) })) },
      { title: label("إجمالي استهلاك كل الكونتينرز", "Total container consumption"), data: [{ soldPCS: number(model.inventoryConsumption.containerSummary.salesOut, lang), wastePCS: number(model.inventoryConsumption.containerSummary.wasteOut, lang), totalUsedPCS: number(model.inventoryConsumption.containerSummary.operationalConsumption, lang) }] },
      { title: label("إجمالي استهلاك كل زيت", "Total consumption by oil"), data: model.inventoryConsumption.oilProductRows.map((row) => ({ oil: row.name, category: row.category, branches: row.branchCount, soldML: number(row.salesOut, lang), rawOilReturnedML: number(row.returnedToStock, lang), wasteML: number(row.wasteOut, lang), totalUsedML: number(row.operationalConsumption, lang) })) },
      { title: label("تفاصيل استهلاك كل زيت حسب الفرع", "Oil consumption by branch"), data: model.inventoryConsumption.oilRows.map((row) => ({ branch: row.branchName, oil: row.productName, category: row.category, soldML: number(row.salesOut, lang), rawOilReturnedML: number(row.returnedToStock, lang), wasteML: number(row.wasteOut, lang), totalUsedML: number(row.operationalConsumption, lang) })) },
      { title: label("إجمالي استهلاك كل كونتينر", "Total consumption by container"), data: model.inventoryConsumption.containerProductRows.map((row) => ({ container: row.name, type: row.category, branches: row.branchCount, soldPCS: number(row.salesOut, lang), wastePCS: number(row.wasteOut, lang), totalUsedPCS: number(row.operationalConsumption, lang) })) },
      { title: label("تفاصيل استهلاك كل كونتينر حسب الفرع", "Container consumption by branch"), data: model.inventoryConsumption.containerRows.map((row) => ({ branch: row.branchName, container: row.productName, type: row.containerType, soldPCS: number(row.salesOut, lang), wastePCS: number(row.wasteOut, lang), totalUsedPCS: number(row.operationalConsumption, lang) })) },
      ] : []),
      { title: label("تغطية المخزون بالأيام", "Inventory coverage days"), data: model.coverageRows.map((row) => ({ branch: row.branchName, product: row.productName, currentQuantity: number(row.currentQuantity, lang, 2), usedQuantity: number(row.usedQuantity, lang, 2), averageDailyUsage: number(row.averagePerDay, lang, 2), coverageDays: row.coverageDays === null ? "—" : number(row.coverageDays, lang, 1) })) },
      { title: label("تفاصيل الفواتير العادية", "Ordinary invoice details"), data: recordRows.sales },
      { title: label("تفاصيل المرتجعات العادية", "Ordinary return details"), data: recordRows.returns },
      { title: label("تفاصيل عمليات الاستبدال", "Exchange details"), data: recordRows.exchanges },
      { title: label("تفاصيل المصروفات", "Expense details"), data: recordRows.expenses },
      { title: label("تفاصيل المشتريات", "Purchase details"), data: recordRows.purchases },
      { title: label("السلف", "Loans"), data: model.records.loans.map((row) => ({ date: recordDateKey(row, ["businessDate", "createdAt"]), branch: row.branchName || "—", employee: row.employeeName || "—", amount: money(row.amount, lang), status: row.status || "—" })) },
      { title: label("الحوافز", "Bonuses"), data: model.records.bonuses.map((row) => ({ type: row.bonusType === "branch_daily" ? label("بونص يومي للفرع", "Branch daily bonus") : label("حافز موظف", "Employee bonus"), date: recordDateKey(row, ["businessDate", "createdAt"]), branch: row.branchName || "—", employee: row.employeeName || "—", amount: money(row.amount, lang), reason: row.note || row.reason || "—" })) },
      { title: label("الهالك", "Waste"), data: recordRows.waste },
      { title: label("تسويات المخزون", "Inventory adjustments"), data: recordRows.adjustments },
      { title: label("التقفيلات اليومية", "Daily closings"), data: recordRows.closings },
      ...(user?.role === "owner" ? [{ title: label("سجل نشاط النظام", "System audit activity"), data: recordRows.logs }] : []),
    ];
    try {
      await exportReportBundleToPDF({
      title: label("تقرير أداء A Perfume Story", "A Perfume Story Performance Report"),
      period: `${range.from} — ${range.to}`,
      summary: [
        [label("إجمالي المبيعات شامل فرق الاستبدال", "Total sales including exchange difference"), money(model.summary.totalSales, lang)],
        [label("المبيعات العادية", "Ordinary sales"), money(model.summary.grossSales, lang)],
        [label("المرتجعات العادية", "Ordinary returns"), money(model.summary.returns, lang)],
        [label("عدد عمليات الاستبدال", "Exchange operations"), number(model.summary.exchangeCount, lang)],
        [label("صافي فرق الاستبدال", "Net exchange difference"), money(model.summary.exchangeNetSales, lang)],
        [label("صافي المبيعات", "Net sales"), money(model.summary.netSales, lang)],
        [label("المصروفات", "Expenses"), money(model.summary.expenses, lang)],
        [label("عدد الفواتير", "Invoices"), number(model.summary.invoices, lang)],
        [label("متوسط الفاتورة", "Average invoice"), money(model.summary.averageInvoice, lang)],
      ],
      sections,
      logo,
      isArabic,
      }, `APS_Report_${range.from}_${range.to}`);
    } catch (error) {
      console.error("Reports PDF export failed:", error);
    }
  };

  const tabs = [
    { id: "overview", title: label("نظرة عامة", "Overview"), icon: <BarChart3 size={16} /> },
    { id: "branches", title: label("الفروع", "Branches"), icon: <Building2 size={16} /> },
    { id: "timing", title: label("أوقات البيع", "Sales hours"), icon: <Clock3 size={16} /> },
    { id: "products", title: label("المنتجات", "Products"), icon: <Package size={16} /> },
    { id: "employees", title: label("الموظفون", "Employees"), icon: <Users size={16} /> },
    { id: "inventory", title: label("المخزون", "Inventory"), icon: <Boxes size={16} /> },
    ...(user?.role === "owner" ? [{ id: "consumption", title: label("الاستهلاك", "Consumption"), icon: <Package size={16} /> }] : []),
    { id: "activity", title: label("حركة النظام", "System activity"), icon: <Activity size={16} /> },
  ];

  const branchGrowthRows = model.branchRows.slice().sort((a, b) => (b.growth ?? -Infinity) - (a.growth ?? -Infinity));
  const employeeGrowthRows = model.employeeRows.slice().sort((a, b) => (b.growth ?? -Infinity) - (a.growth ?? -Infinity));
  const topContainerRows = model.containerTopRows;
  const coverageColumns = [
    { key: "branchName", title: label("الفرع", "Branch") },
    { key: "productName", title: label("المنتج", "Product") },
    { key: "currentQuantity", title: label("الرصيد الحالي", "Current stock"), align: "end", render: (row) => `${number(row.currentQuantity, lang, 2)} ${row.unit}` },
    { key: "usedQuantity", title: label("المستخدم خلال الفترة", "Used in period"), align: "end", render: (row) => `${number(row.usedQuantity, lang, 2)} ${row.unit}` },
    { key: "coverageDays", title: label("أيام التغطية", "Coverage days"), align: "end", render: (row) => row.coverageDays === null ? "—" : `${number(row.coverageDays, lang, 1)} ${label("يوم", "days")}` },
  ];

  return (
    <div className="aps-owner-reports" dir={isArabic ? "rtl" : "ltr"}>
      <AppPageHeader
        title={label("مركز التقارير والتحليلات", "Reports & Business Intelligence")}
        subtitle={label("مراجعة أداء الفروع والمبيعات والموظفين والمنتجات والمخزون من مكان واحد.", "Review branch, sales, employee, product and inventory performance from one workspace.")}
        icon={<BarChart3 size={22} />}
        actions={
          <div className="aps-owner-report-actions">
            {(user?.role === "owner" || user?.role === "supervisor") && (
              <AppButton variant="secondary" leftIcon={<Target size={16} />} onClick={() => navigate("/targets")}>{label("التارجت والأداء", "Targets & Performance")}</AppButton>
            )}
            <AppButton variant="secondary" leftIcon={<FileSpreadsheet size={16} />} onClick={handleExcel} disabled={loading || (user?.role === "owner" && (logsLoading || Boolean(logsLoadError)))}><span>{label("تصدير Excel", "Export Excel")}</span></AppButton>
            <AppButton variant="outlinePrimary" leftIcon={<FileText size={16} />} onClick={handlePDF} disabled={loading || (user?.role === "owner" && (logsLoading || Boolean(logsLoadError)))}><span>{label("تصدير PDF", "Export PDF")}</span></AppButton>
          </div>
        }
      />

      <AppCard className="aps-owner-report-filter" padding="lg">
        <div className="aps-owner-report-filter-head"><CalendarDays size={17} /><strong>{label("الفترة ونطاق التقرير", "Reporting period & scope")}</strong></div>
        <div className="aps-owner-report-filter-grid">
          <label><span>{label("الشهر", "Month")}</span><input type="month" value={range.from.slice(0, 7)} onChange={(event) => handleMonthChange(event.target.value)} /></label>
          <label><span>{label("من تاريخ", "From")}</span><input type="date" value={range.from} max={range.to} onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))} /></label>
          <label><span>{label("إلى تاريخ", "To")}</span><input type="date" value={range.to} min={range.from} onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))} /></label>
          <div className="aps-owner-report-scope"><small>{label("نطاق الفروع", "Branch scope")}</small><strong>{branchScopeLabel}</strong></div>
          <div className="aps-owner-report-presets">
            <button type="button" onClick={setThisMonth}>{label("هذا الشهر", "This month")}</button>
            <button type="button" onClick={setLastMonth}>{label("الشهر السابق", "Last month")}</button>
          </div>
        </div>
        <div className="aps-owner-report-period-note">{label(`الفترة تشمل ${number(periodDays, lang)} يومًا. مقارنة النمو بالفترة السابقة المساوية لها في عدد الأيام. التارجت الشهري يُحسب بنسبة الأيام المتداخلة مع الفترة.`, `The range covers ${periodDays} days. Growth is compared with the immediately preceding period of equal length. Monthly targets are prorated by overlapping days.`)}</div>
      </AppCard>

      {model.dataWarnings.length > 0 && (
        <div className="aps-owner-report-warning">
          <Activity size={17} />
          <div><strong>{label("بعض مصادر البيانات لم تُحمّل", "Some report sources could not be loaded")}</strong><p>{model.dataWarnings.map((warning) => warning.source).join("، ")}</p></div>
        </div>
      )}

      <div className="aps-owner-report-tabs" role="tablist" aria-label={label("أقسام التقارير", "Report sections")}>
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? "is-active" : ""} onClick={() => setActiveTab(tab.id)}>
            {tab.icon}<span>{tab.title}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <AppCard padding="xl"><div className="aps-owner-report-loading"><RefreshCw size={20} className="aps-spin" />{label("جاري تجميع بيانات التقارير حسب صلاحياتك...", "Loading report data for your access scope...")}</div></AppCard>
      ) : (
        <>
          {activeTab === "overview" && (
            <>
              <div className="aps-owner-report-kpis">
                <div className="aps-owner-report-kpi"><span>{label("إجمالي المبيعات شامل فرق الاستبدال", "Total sales including exchange difference")}</span><strong>{money(model.summary.totalSales, lang)} <small>{currencyLabel}</small></strong><TrendingUp size={19} /></div>
                <div className="aps-owner-report-kpi"><span>{label("المبيعات العادية", "Ordinary sales")}</span><strong>{money(model.summary.grossSales, lang)} <small>{currencyLabel}</small></strong><Receipt size={19} /></div>
                <div className="aps-owner-report-kpi"><span>{label("قيمة المرتجعات العادية", "Ordinary returns")}</span><strong>{money(model.summary.returns, lang)} <small>{currencyLabel}</small></strong><RefreshCw size={19} /></div>
                <div className="aps-owner-report-kpi"><span>{label("فرق الاستبدال (مُدرج في الإجمالي)", "Exchange difference (included in total)")}</span><strong>{money(model.summary.exchangeNetSales, lang)} <small>{currencyLabel}</small></strong><Repeat2 size={19} /></div>
                <div className="aps-owner-report-kpi"><span>{label("عمليات الاستبدال", "Exchange operations")}</span><strong>{number(model.summary.exchangeCount, lang)}</strong><Repeat2 size={19} /></div>
                <div className="aps-owner-report-kpi"><span>{label("صافي المبيعات", "Net sales")}</span><strong>{money(model.summary.netSales, lang)} <small>{currencyLabel}</small></strong><Wallet size={19} /></div>
                <div className="aps-owner-report-kpi"><span>{label("إجمالي المصروفات", "Expenses")}</span><strong>{money(model.summary.expenses, lang)} <small>{currencyLabel}</small></strong><Wallet size={19} /></div>
                <div className="aps-owner-report-kpi"><span>{label("عدد الفواتير", "Invoices")}</span><strong>{number(model.summary.invoices, lang)}</strong><FileText size={19} /></div>
                <div className="aps-owner-report-kpi"><span>{label("متوسط الفاتورة", "Average invoice")}</span><strong>{money(model.summary.averageInvoice, lang)} <small>{currencyLabel}</small></strong><BarChart3 size={19} /></div>
              </div>
              <ReportSection title={label("توزيع التحصيل وفروق الاستبدال حسب وسيلة الدفع", "Collections and exchange differences by payment method")} description={label("يفصل التحصيل العادي عن فروق الاستبدال المحصلة أو المردودة، ويعرض صافي كل وسيلة دفع.", "Separates ordinary sales from exchange differences collected or refunded, then reconciles each payment method.")} icon={<Wallet size={18} />}>
                <ReportTable lang={lang} columns={paymentMethodColumns} rows={paymentMethodRows} />
              </ReportSection>
              <div className="aps-owner-report-chart-grid">
                <ReportSection title={label("اتجاه صافي المبيعات", "Net sales trend")} description={label("المبيعات والمرتجعات العادية مضافًا إليها صافي فرق الاستبدال حسب تاريخ العملية.", "Ordinary sales less returns, plus net exchange differences by transaction date.")} icon={<TrendingUp size={18} />}>
                  <MeasuredChart className="aps-owner-report-chart"><DeferredChart component={ReportsNetSalesChart} className="aps-deferred-chart-fill" data={model.dailyRows} locale={lang === "ar" ? "ar-EG" : "en-US"} formatValue={(value) => money(value, lang)} fallbackLabel={label("جاري تحميل الرسم البياني...", "Loading chart…")} /></MeasuredChart>
                </ReportSection>
                <ReportSection title={label("ترتيب الفروع حسب التارجت", "Branch target ranking")} description={label("ترتيب تنازلي وفق صافي المبيعات مقارنة بالتارجت المحسوب للفترة.", "Descending by net sales against prorated target for the selected range.")} icon={<Target size={18} />}>
                  <ReportTable lang={lang} columns={branchColumns.slice(0, 2).concat(branchColumns.slice(5))} rows={model.branchRows.slice(0, 6)} />
                </ReportSection>
              </div>
              <ReportSection title={label("أداء ساعات البيع", "Sales by hour")} description={label("الذروة وأقل ساعة نشطة حسب إجمالي قيمة الفواتير المسجلة.", "Peak and quietest active hours by recorded invoice value.")} icon={<Clock3 size={18} />}>
                <div className="aps-owner-report-insights">
                  <div><small>{label("ساعة الذروة", "Peak hour")}</small><strong>{model.peakHour ? `${model.peakHour.label} · ${money(model.peakHour.sales, lang)} ${currencyLabel}` : "—"}</strong></div>
                  <div><small>{label("أقل ساعة نشطة", "Quietest active hour")}</small><strong>{model.quietHour ? `${model.quietHour.label} · ${money(model.quietHour.sales, lang)} ${currencyLabel}` : "—"}</strong></div>
                </div>
              </ReportSection>
            </>
          )}

          {activeTab === "branches" && (
            <>
              <ReportSection title={label("أداء الفروع وتحقيق التارجت", "Branch performance & target achievement")} description={label("المبيعات والمرتجعات والمصروفات والتارجت لكل فرع.", "Sales, refunds, expenses and target progress for each branch.")} icon={<Building2 size={18} />}>
                <ReportTable lang={lang} columns={branchColumns} rows={model.branchRows} />
              </ReportSection>
              <ReportSection title={label("نمو المبيعات والفواتير حسب الفرع", "Sales and invoice growth by branch")} description={label("مقارنة الفترة بالفترة السابقة المساوية لها في عدد الأيام.", "Compare the selected range with the preceding equal-length range.")} icon={<TrendingUp size={18} />}>
                <ReportTable lang={lang} columns={growthColumns} rows={branchGrowthRows.map((row) => ({ ...row, name: row.name }))} />
              </ReportSection>
            </>
          )}

          {activeTab === "timing" && (
            <ReportSection title={label("تحليل وقت البيع خلال اليوم", "Daily sales-hour analysis")} description={label("الأقل نشاطًا يقارن الساعات التي سجلت فواتير فقط؛ لا يفترض ساعات عمل الفرع.", "Quietest hour compares only hours with recorded invoices; branch opening hours are not assumed.")} icon={<Clock3 size={18} />}>
              <div className="aps-owner-report-insights">
                <div><small>{label("أعلى قيمة مبيعات", "Highest sales hour")}</small><strong>{model.peakHour ? `${model.peakHour.label} · ${money(model.peakHour.sales, lang)} ${currencyLabel}` : "—"}</strong></div>
                <div><small>{label("أقل قيمة في ساعة نشطة", "Lowest sales in an active hour")}</small><strong>{model.quietHour ? `${model.quietHour.label} · ${money(model.quietHour.sales, lang)} ${currencyLabel}` : "—"}</strong></div>
              </div>
              <MeasuredChart className="aps-owner-report-chart aps-owner-report-hour-chart"><DeferredChart component={ReportsHourlyChart} className="aps-deferred-chart-fill" data={model.hourlyRows} locale={lang === "ar" ? "ar-EG" : "en-US"} formatValue={(value, name) => [name === "sales" ? money(value, lang) : number(value, lang), name === "sales" ? label("المبيعات", "Sales") : label("الفواتير", "Invoices")]} fallbackLabel={label("جاري تحميل الرسم البياني...", "Loading chart…")} /></MeasuredChart>
              <ReportTable lang={lang} columns={[{ key: "label", title: label("الساعة", "Hour") }, { key: "invoices", title: label("عدد الفواتير", "Invoices"), align: "end", render: (row) => number(row.invoices, lang) }, { key: "sales", title: label("المبيعات", "Sales"), align: "end", render: (row) => money(row.sales, lang) }]} rows={model.hourlyRows.filter((row) => row.invoices > 0)} />
              <h4>{label("ساعة الذروة وأقل ساعة نشطة لكل فرع", "Peak and quietest active hour by branch")}</h4>
              <ReportTable lang={lang} columns={[{ key: "branchName", title: label("الفرع", "Branch") }, { key: "peakHour", title: label("ذروة البيع", "Peak hour") }, { key: "peakSales", title: label("قيمة الذروة", "Peak sales"), align: "end", render: (row) => money(row.peakSales, lang) }, { key: "quietHour", title: label("أقل ساعة نشطة", "Quietest active hour") }, { key: "quietSales", title: label("قيمة الساعة", "Hour sales"), align: "end", render: (row) => money(row.quietSales, lang) }, { key: "invoiceCount", title: label("الفواتير", "Invoices"), align: "end", render: (row) => number(row.invoiceCount, lang) }]} rows={model.branchHourlyRows} />
            </ReportSection>
          )}

          {activeTab === "products" && (
            <>
              <ReportSection title={label("الزيوت الأكثر استخدامًا في المبيعات", "Best-selling oils by usage")} description={label("الترتيب حسب استهلاك الزيت الفعلي المسجل في دفتر حركة المخزون (ملليلتر).", "Ranked by actual oil consumption recorded in the stock ledger (milliliters).") } icon={<Package size={18} />}>
                <ReportTable lang={lang} columns={[{ key: "name", title: label("الزيت", "Oil") }, { key: "category", title: label("التصنيف", "Category") }, { key: "quantity", title: label("الاستهلاك", "Consumption"), align: "end", render: (row) => `${number(row.quantity, lang)} ${volumeUnitLabel(lang)}` }]} rows={model.oilTopRows.slice(0, 15)} />
              </ReportSection>
              <ReportSection title={label("الزيوت الأقل استخدامًا", "Lowest-selling oils")} description={label("يشمل الزيوت التي لم تسجل استهلاكًا خلال الفترة أيضًا.", "Includes oils with no recorded usage during the selected range.")} icon={<Package size={18} />}>
                <ReportTable lang={lang} columns={[{ key: "name", title: label("الزيت", "Oil") }, { key: "category", title: label("التصنيف", "Category") }, { key: "quantity", title: label("الاستهلاك", "Consumption"), align: "end", render: (row) => `${number(row.quantity, lang)} ${volumeUnitLabel(lang)}` }]} rows={model.oilLowRows.slice(0, 15)} />
              </ReportSection>
              <ReportSection title={label("ترتيب الكونتينرز المستخدمة", "Container usage ranking")} description={label("عدد العبوات والكونتينرز الخارجة مع المبيعات، من الأكبر للأقل.", "Containers issued with sales, ranked from highest to lowest.")} icon={<Package size={18} />}>
                <ReportTable lang={lang} columns={containerUsageColumns} rows={topContainerRows} />
              </ReportSection>
            </>
          )}

          {activeTab === "employees" && (
            <>
              <ReportSection title={label("مبيعات وأداء الموظفين", "Employee sales performance")} description={label("صافي المبيعات بعد المرتجعات وعدد الفواتير ومتوسط صافي الفاتورة.", "Net sales after refunds, invoice count and average net invoice value.")} icon={<Users size={18} />}>
                <ReportTable lang={lang} columns={employeeColumns} rows={model.employeeRows} />
              </ReportSection>
              <ReportSection title={label("نمو المبيعات والفواتير لكل سيلز", "Sales and invoice growth per salesperson")} description={label("مقارنة الفترة الحالية بالفترة السابقة المساوية لها في عدد الأيام.", "Current range compared with the preceding equal-length range.")} icon={<TrendingUp size={18} />}>
                <ReportTable lang={lang} columns={[{ key: "employeeName", title: label("الموظف", "Employee") }, { key: "branches", title: label("الفروع", "Branches") }, { key: "netSales", title: label("صافي المبيعات", "Net sales"), align: "end", render: (row) => money(row.netSales, lang) }, { key: "previousNetSales", title: label("الفترة السابقة", "Previous"), align: "end", render: (row) => money(row.previousNetSales, lang) }, { key: "growth", title: label("نمو المبيعات", "Sales growth"), align: "end", render: (row) => growthLabel(row.growth, lang) }, { key: "invoiceGrowth", title: label("نمو الفواتير", "Invoice growth"), align: "end", render: (row) => growthLabel(row.invoiceGrowth, lang) }, { key: "averageInvoice", title: label("متوسط الفاتورة", "Average invoice"), align: "end", render: (row) => money(row.averageInvoice, lang) }, { key: "averageInvoiceGrowth", title: label("نمو متوسط الفاتورة", "Average invoice growth"), align: "end", render: (row) => growthLabel(row.averageInvoiceGrowth, lang) }]} rows={employeeGrowthRows} />
              </ReportSection>
            </>
          )}

          {activeTab === "inventory" && (
            <>
              <ReportSection title={label("أيام تغطية المخزون", "Inventory coverage days")} description={label("الرصيد الحالي ÷ متوسط الاستهلاك اليومي خلال الفترة المحددة. لا تظهر أيام تغطية عند عدم وجود استهلاك مسجل.", "Current on-hand stock divided by average daily usage in the selected range. Coverage is blank when no usage is recorded.")} icon={<Boxes size={18} />}>
                <ReportTable lang={lang} columns={coverageColumns} rows={model.coverageRows} />
              </ReportSection>
              <ReportSection title={label("تفاصيل كمية الزيوت المستخدمة", "Detailed oil consumption")} description={label("من تاريخ إلى تاريخ، حسب الفرع والزيت، بالملليلتر.", "Date-range consumption by branch and oil, in milliliters.")} icon={<Package size={18} />}>
                <div className="aps-owner-report-total-line"><span>{label("إجمالي استهلاك الزيوت", "Total oil consumption")}</span><strong>{number(model.oilUsage.reduce((sum, row) => sum + row.quantity, 0), lang)} {volumeUnitLabel(lang)}</strong></div>
                <ReportTable lang={lang} columns={simpleUsageColumns} rows={model.oilUsage} />
              </ReportSection>
              <ReportSection title={label("تفاصيل كمية الكونتينرز المستخدمة", "Detailed container consumption")} description={label("من تاريخ إلى تاريخ، حسب الفرع والكونتينر، بالقطعة. مرتجع العطر الجاهز لا يُخصم كمرتجع عبوة.", "Date-range container usage by branch, in pieces. A returned ready perfume is not a container return.")} icon={<Boxes size={18} />}>
                <div className="aps-owner-report-total-line"><span>{label("إجمالي الكونتينرز المستخدمة", "Total containers used")}</span><strong>{number(model.containerUsage.reduce((sum, row) => sum + row.quantity, 0), lang)} {pieceUnitLabel(lang)}</strong></div>
                <ReportTable lang={lang} columns={containerUsageColumns} rows={model.containerUsage} />
              </ReportSection>
            </>
          )}

          {activeTab === "consumption" && user?.role === "owner" && (
            consumptionLoadErrors.length ? (
              <div className="aps-owner-report-warning">
                <Activity size={17} />
                <div><strong>{label("تعذر تحميل بيانات الاستهلاك كاملة", "Consumption data could not be fully loaded")}</strong><p>{consumptionLoadErrors.map((warning) => warning.source).join("، ")}</p></div>
              </div>
            ) : <>
              <div className="aps-owner-report-kpis aps-owner-report-kpis-compact">
                <div className="aps-owner-report-kpi"><span>{label("إجمالي الزيت المستخدم", "Total oil used")}</span><strong>{number(model.inventoryConsumption.oilSummary.operationalConsumption, lang)} {volumeUnitLabel(lang)}</strong><small>{label("صافي الزيت المباع + الهالك، بعد خصم مرتجع الزيت الخام فقط", "Net oil sold + waste, after raw-oil returns only")}</small></div>
                <div className="aps-owner-report-kpi"><span>{label("إجمالي العبوات المستخدمة", "Total containers used")}</span><strong>{number(model.inventoryConsumption.containerSummary.operationalConsumption, lang)} {pieceUnitLabel(lang)}</strong><small>{label("العبوات المباعة + الهالك. مرتجع العطر الجاهز لا يُخصم كمرتجع عبوة.", "Containers sold + waste. A returned ready perfume is not a returned empty container.")}</small></div>
              </div>
              <ReportSection title={label("استهلاك الزيت حسب التصنيف", "Oil usage by category")} description={label("كل تصنيف يوضح الزيت المباع، ومرتجع الزيت الخام فقط، والهالك، ثم إجمالي الاستخدام بالملليلتر.", "Each category shows oil sold, raw oil returned only, waste, and total use in millilitres.")} icon={<Package size={18} />}>
                <div className="aps-owner-report-total-line"><span>{label("إجمالي كل الزيوت", "All oils total")}</span><strong>{number(model.inventoryConsumption.oilSummary.operationalConsumption, lang)} {volumeUnitLabel(lang)}</strong></div>
                <ReportTable lang={lang} columns={consumptionOilSummaryColumns} rows={model.inventoryConsumption.oilCategoryRows} />
              </ReportSection>
              <ReportSection title={label("استهلاك كل زيت على حدة", "Usage for each oil")} description={label("إجمالي كل زيت باسمه، مع الكمية المباعة ومرتجع الزيت الخام والهالك وإجمالي الاستخدام.", "Each oil by name, with sold quantity, raw-oil returns, waste and total use.")} icon={<Package size={18} />}>
                <ReportTable lang={lang} columns={consumptionOilProductColumns} rows={model.inventoryConsumption.oilProductRows} />
              </ReportSection>
              <ReportSection title={label("تفاصيل استهلاك الزيوت حسب الفرع", "Oil usage by branch")} description={label("تفصيل الكمية المستخدمة لكل زيت في كل فرع. رجوع العطر الجاهز لا يخصم زيتًا خامًا.", "Usage for each oil by branch. Returning a ready-made perfume does not return raw oil.")} icon={<Package size={18} />}>
                <ReportTable lang={lang} columns={consumptionOilDetailColumns} rows={model.inventoryConsumption.oilRows} />
              </ReportSection>
              <ReportSection title={label("استهلاك العبوات حسب النوع والمقاس", "Container usage by type and size")} description={label("عدد العبوات المباعة والهالك بالقطعة. لا يتم خصم مرتجع المنتج الجاهز كمرتجع عبوة.", "Containers sold and wasted, measured in pieces. Ready-product returns are not container returns.")} icon={<Boxes size={18} />}>
                <ReportTable lang={lang} columns={consumptionContainerSummaryColumns} rows={model.inventoryConsumption.containerProductRows} />
              </ReportSection>
              <ReportSection title={label("تفاصيل استهلاك العبوات حسب الفرع", "Container usage by branch")} description={label("تفصيل كل نوع ومقاس عبوة في كل فرع. مرتجع المنتج الجاهز لا يُحسب مرتجع عبوة.", "Each container type and size by branch. Returning a ready product is not counted as a container return.")} icon={<Boxes size={18} />}>
                <ReportTable lang={lang} columns={consumptionContainerDetailColumns} rows={model.inventoryConsumption.containerRows} />
              </ReportSection>
            </>
          )}

          {activeTab === "activity" && (
            <>
              <div className="aps-owner-report-kpis aps-owner-report-kpis-compact">
                <div className="aps-owner-report-kpi"><span>{label("حركة المشتريات", "Purchase operations")}</span><strong>{number(model.records.purchases.length, lang)}</strong><small>{number(model.summary.purchaseQuantity, lang, 2)} {label("وحدة", "units")}</small></div>
                <div className="aps-owner-report-kpi"><span>{label("حركات الهالك", "Waste movements")}</span><strong>{number(model.summary.wasteMovements, lang)}</strong></div>
                <div className="aps-owner-report-kpi"><span>{label("التسويات", "Adjustments")}</span><strong>{number(model.records.adjustments.length, lang)}</strong><small>{number(model.summary.adjustmentQuantity, lang, 2)} {label("وحدة", "units")}</small></div>
                <div className="aps-owner-report-kpi"><span>{label("السلف", "Loans")}</span><strong>{money(model.summary.loans, lang)} {currencyLabel}</strong></div>
                <div className="aps-owner-report-kpi"><span>{label("الحوافز", "Bonuses")}</span><strong>{money(model.summary.bonuses, lang)} {currencyLabel}</strong></div>
                <div className="aps-owner-report-kpi"><span>{label("التقفيلات اليومية", "Daily closings")}</span><strong>{number(model.records.dailyClosings.length, lang)}</strong></div>
              </div>
              <ReportSection title={label("تفاصيل المصروفات", "Expense details")} icon={<Wallet size={18} />}>
                <ReportTable lang={lang} columns={[{ key: "date", title: label("التاريخ", "Date") }, { key: "branch", title: label("الفرع", "Branch") }, { key: "category", title: label("التصنيف", "Category") }, { key: "note", title: label("البيان", "Description") }, { key: "amount", title: label("المبلغ", "Amount"), align: "end", render: (row) => money(row.amount, lang) }]} rows={recordRows.expenses} />
              </ReportSection>
              <ReportSection title={label("تفاصيل المرتجعات", "Returns details")} icon={<RefreshCw size={18} />}>
                <ReportTable lang={lang} columns={[{ key: "date", title: label("تاريخ المرتجع", "Return date") }, { key: "branch", title: label("الفرع", "Branch") }, { key: "invoice", title: label("الفاتورة", "Invoice") }, { key: "employee", title: label("السيلز الأصلي", "Original salesperson") }, { key: "amount", title: label("القيمة", "Amount"), align: "end", render: (row) => money(row.amount, lang) }, { key: "quantity", title: label("الكمية", "Quantity"), align: "end", render: (row) => number(row.quantity, lang) }]} rows={recordRows.returns} />
              </ReportSection>
              <ReportSection title={label("تفاصيل المشتريات", "Purchase details")} icon={<Package size={18} />}>
                <ReportTable lang={lang} columns={[{ key: "date", title: label("التاريخ", "Date") }, { key: "branchName", title: label("الفرع", "Branch") }, { key: "userName", title: label("بواسطة", "Entered by") }, { key: "productId", title: label("كود المنتج", "Product ID") }, { key: "quantity", title: label("الكمية", "Quantity"), align: "end", render: (row) => number(row.quantity, lang) }]} rows={recordRows.purchases} />
              </ReportSection>
              <ReportSection title={label("الهالك والتسويات", "Waste and adjustments")} icon={<Activity size={18} />}>
                <h4>{label("الهالك", "Waste")}</h4>
                <ReportTable lang={lang} columns={[{ key: "date", title: label("التاريخ", "Date") }, { key: "branch", title: label("الفرع", "Branch") }, { key: "product", title: label("المنتج", "Product") }, { key: "quantity", title: label("الكمية", "Quantity"), align: "end" }, { key: "reason", title: label("السبب", "Reason") }]} rows={recordRows.waste} />
                <h4>{label("تعديلات المخزون", "Stock adjustments")}</h4>
                <ReportTable lang={lang} columns={[{ key: "date", title: label("التاريخ", "Date") }, { key: "branch", title: label("الفرع", "Branch") }, { key: "product", title: label("المنتج", "Product") }, { key: "type", title: label("النوع", "Type") }, { key: "quantity", title: label("الكمية", "Quantity"), align: "end" }, { key: "reason", title: label("السبب", "Reason") }]} rows={recordRows.adjustments} />
              </ReportSection>
              <ReportSection title={label("التقفيلات اليومية وسجل النشاط", "Daily closings and audit activity")} icon={<Activity size={18} />}>
                <h4>{label("التقفيلات", "Daily closings")}</h4>
                <ReportTable lang={lang} columns={[{ key: "date", title: label("التاريخ", "Date") }, { key: "branch", title: label("الفرع", "Branch") }, { key: "cash", title: label("كاش فعلي", "Actual cash"), align: "end", render: (row) => money(row.cash, lang) }, { key: "visa", title: label("فيزا فعلية", "Actual Visa"), align: "end", render: (row) => money(row.visa, lang) }, { key: "instapay", title: label("إنستاباي فعلي", "Actual InstaPay"), align: "end", render: (row) => money(row.instapay, lang) }]} rows={recordRows.closings} />
                {user?.role === "owner" && <>
                  <h4>{label("سجل النشاط", "Audit logs")}</h4>
                  {logsLoading ? (
                    <div className="aps-owner-report-loading"><RefreshCw size={18} className="aps-spin" />{label("جاري تحميل سجلات الفترة المحددة...", "Loading audit logs for the selected period...")}</div>
                  ) : logsLoadError ? (
                    <div className="aps-owner-report-warning">
                      <Activity size={17} />
                      <div>
                        <strong>{label("تعذر تحميل سجل النشاط", "Unable to load audit logs")}</strong>
                        <p>{localizeNotificationError(logsLoadError, lang)}</p>
                        <button type="button" onClick={() => setLogsReloadKey((value) => value + 1)}>
                          {label("إعادة المحاولة", "Retry")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <ReportTable lang={lang} columns={[{ key: "date", title: label("التاريخ", "Date") }, { key: "module", title: label("القسم", "Module") }, { key: "action", title: label("العملية", "Action") }, { key: "by", title: label("بواسطة", "Performed by") }, { key: "branch", title: label("الفرع", "Branch") }, { key: "status", title: label("الحالة", "Status") }]} rows={recordRows.logs} />
                  )}
                  <p className="aps-owner-report-period-note">{label("يعرض التقرير سجلات Audit داخل الفترة المحددة ونطاق الفرع المختار فقط. لا تمثل كل السجلات التي ينشئها العميل إثباتًا مستقلًا عن تنفيذ العملية الخلفية.", "The report loads audit logs only within the selected date range and branch scope. Client-originated entries are not independent proof of backend execution.")}</p>
                </>}
              </ReportSection>
            </>
          )}
        </>
      )}
      <div className="aps-owner-report-footer-note">{label("ملاحظة محاسبية: صافي المبيعات = إجمالي الفواتير المكتملة − المرتجعات المسجلة في تاريخ حدوثها. التقرير لا يسمي الفرق بين المبيعات والمصروفات صافي ربح لعدم اكتمال تكلفة المشتريات التاريخية.", "Accounting note: Net sales = completed invoice totals − refunds recorded during the selected period. This report does not label sales less expenses as net profit because historical purchase costs are incomplete.")}</div>
    </div>
  );
}

function invoiceAmountSafe(invoice) {
  return Number(invoice?.total ?? invoice?.finalTotal ?? invoice?.netTotal ?? 0) || 0;
}
