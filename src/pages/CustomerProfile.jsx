import { formatInteger } from "../utils/numberFormat";
import { currencyLabel, volumeUnitLabel } from "../utils/localeLabels";
import AsyncActionButton from "../components/ui/AsyncActionButton";
import { lazy, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock3,
  FileText,
  MessageCircle,
  Package,
  Plus,
  ReceiptText,
  RotateCcw,
  Save,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { db } from "../firebaseDb";
import { useTranslate } from "../useTranslate";
import { useAuth } from "../store/useAuth";
import { isDateInRange } from "../utils/dateFilter";
import { localizeProductCategory } from "../utils/productLabels";
import { isCancelledInvoice, isInvoiceCancellationRecord } from "../utils/invoiceCancellation";
import {
  businessDateKeyToUtcDate,
  getBusinessDateKey,
  getRecordBusinessDate,
  normalizeBusinessDateKey,
} from "../utils/businessDay";
import {
  getCustomerReturnAmount,
  resolveCustomerTier,
} from "../features/customers/utils/customerTier";
import toast from "../utils/localizedToast";
import DeferredChart from "../components/ui/DeferredChart";
import "./customers.css";

const CustomerSpendingChart = lazy(() => import("../components/charts/CustomerSpendingChart"));

const RETURN_QUERY_BATCH_SIZE = 30;

function asDate(value) {
  if (!value) return null;
  const date = typeof value?.toDate === "function"
    ? value.toDate()
    : typeof value?.seconds === "number"
      ? new Date(value.seconds * 1000)
      : value instanceof Date
        ? value
        : new Date(value);
  return Number.isFinite(date?.getTime?.()) ? date : null;
}

function recordSortTime(record, fields = ["createdAt"]) {
  for (const field of fields) {
    const date = asDate(record?.[field]);
    if (date) return date.getTime();
  }
  const businessDate = getRecordBusinessDate(record, fields);
  return businessDate ? new Date(`${businessDate}T12:00:00.000Z`).getTime() : 0;
}

function formatRecordDate(record, fields, locale) {
  const businessDate = getRecordBusinessDate(record, fields);
  const date = businessDateKeyToUtcDate(businessDate);
  return date
    ? date.toLocaleDateString(locale, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" })
    : "—";
}

function formatMoney(value, lang) {
  return `${formatInteger(Number(value) || 0, lang)} ${currencyLabel(lang)}`;
}

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return parts.length ? parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase() : "?";
}

function getReturnItemAmount(item) {
  return getCustomerReturnAmount(item);
}

export default function CustomerProfile() {
  const { t, tt, lang } = useTranslate();
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  const [customer, setCustomer] = useState(null);
  const [sales, setSales] = useState([]);
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [returnsLoading, setReturnsLoading] = useState(false);
  const [returnsError, setReturnsError] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [openInvoiceId, setOpenInvoiceId] = useState(null);
  const [tagInput, setTagInput] = useState("");
  const locale = lang === "ar" ? "ar-EG" : "en-US";

  useEffect(() => {
    if (!isOwner || !id) return undefined;

    setLoading(true);
    const unsubscribeCustomer = onSnapshot(
      doc(db, "customers", id),
      (customerSnapshot) => {
        setCustomer(customerSnapshot.exists()
          ? { id: customerSnapshot.id, ...customerSnapshot.data() }
          : null);
      },
      (error) => {
        console.error("Customer profile error:", error);
        setCustomer(null);
        setLoading(false);
      },
    );

    const salesQuery = query(
      collection(db, "sales"),
      where("customerId", "==", id),
    );
    const unsubscribeSales = onSnapshot(
      salesQuery,
      (salesSnapshot) => {
        setSales(salesSnapshot.docs.map((saleDocument) => ({
          id: saleDocument.id,
          ...saleDocument.data(),
        })));
        setLoading(false);
      },
      (error) => {
        console.error("Customer sales error:", error);
        setSales([]);
        setLoading(false);
      },
    );

    return () => {
      unsubscribeCustomer();
      unsubscribeSales();
    };
  }, [id, isOwner]);

  // Refund documents reference the original sale through invoiceDocId. Query
  // those exact invoices in Firestore-compatible batches rather than scanning
  // the complete returns collection or assuming a customerId exists on returns.
  useEffect(() => {
    const invoiceIds = [...new Set(sales.map((sale) => sale.id).filter(Boolean))];
    if (!invoiceIds.length) {
      setReturns([]);
      setReturnsLoading(false);
      setReturnsError(false);
      return undefined;
    }

    let active = true;
    setReturnsLoading(true);
    setReturnsError(false);

    const loadCustomerReturns = async () => {
      try {
        const batches = [];
        for (let index = 0; index < invoiceIds.length; index += RETURN_QUERY_BATCH_SIZE) {
          batches.push(invoiceIds.slice(index, index + RETURN_QUERY_BATCH_SIZE));
        }

        const snapshots = await Promise.all(batches.map((batch) => getDocs(query(
          collection(db, "returns"),
          where("invoiceDocId", "in", batch),
        ))));

        if (!active) return;
        const rows = snapshots.flatMap((snapshot) => snapshot.docs.map((returnDocument) => ({
          id: returnDocument.id,
          ...returnDocument.data(),
        })));
        setReturns(rows
          .filter((row) => row?.status !== "reversed" && row?.isReversed !== true)
          .filter((row) => !isInvoiceCancellationRecord(row))
          .filter((row) => !row.type || row.type === "refund" || row.type === "exchange")
          .sort((a, b) => recordSortTime(b, ["refundDate", "createdAt"]) - recordSortTime(a, ["refundDate", "createdAt"])));
        setReturnsLoading(false);
      } catch (error) {
        console.error("Customer returns error:", error);
        if (active) {
          setReturns([]);
          setReturnsLoading(false);
          setReturnsError(true);
        }
      }
    };

    loadCustomerReturns();
    return () => { active = false; };
  }, [sales]);

  const saveCustomerNotes = async () => {
    if (!customer?.id) return;
    try {
      await updateDoc(doc(db, "customers", id), {
        notes: customer.notes || "",
        tags: customer.tags || [],
      });
      toast.success(t("common.success"));
    } catch (error) {
      console.error("Save customer notes error:", error);
      toast.error(t("common.error"));
    }
  };

  const addTag = () => {
    const nextTag = tagInput.trim();
    if (!nextTag || (customer?.tags || []).includes(nextTag)) return;
    setCustomer((previous) => ({
      ...previous,
      tags: [...(previous?.tags || []), nextTag],
    }));
    setTagInput("");
  };

  const removeTag = (tag) => {
    setCustomer((previous) => ({
      ...previous,
      tags: (previous?.tags || []).filter((item) => item !== tag),
    }));
  };

  const filteredSales = useMemo(() => sales.filter((sale) => (
    isDateInRange(sale.businessDate || sale.saleDate || sale.createdAt, fromDate, toDate)
  )), [sales, fromDate, toDate]);
  const salesForMetrics = useMemo(
    () => filteredSales.filter((sale) => !isCancelledInvoice(sale)),
    [filteredSales],
  );
  const filteredReturns = useMemo(() => returns.filter((refund) => (
    refund?.status !== "reversed" && refund?.isReversed !== true &&
    isDateInRange(refund.businessDate || refund.refundDate || refund.createdAt, fromDate, toDate)
  )), [returns, fromDate, toDate]);

  const metrics = useMemo(() => {
    const grossRevenue = salesForMetrics.reduce((sum, sale) => sum + (Number(sale.total) || 0), 0);
    const refundedAmount = salesForMetrics.reduce((sum, sale) => sum + (Number(sale.refundedAmount) || 0), 0);
    const netSpent = grossRevenue - refundedAmount;
    return {
      grossRevenue,
      refundedAmount,
      netSpent,
      avgSpend: netSpent / (salesForMetrics.length || 1),
    };
  }, [salesForMetrics]);

  const topProducts = useMemo(() => {
    const productStats = new Map();
    salesForMetrics.forEach((sale) => {
      (sale.items || []).forEach((item) => {
        const name = item.name || t("common.unknown");
        productStats.set(name, (productStats.get(name) || 0) + (Number(item.qty) || 0));
      });
    });
    return [...productStats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [salesForMetrics, t]);

  const chartData = useMemo(() => [...salesForMetrics]
    .sort((a, b) => recordSortTime(a, ["saleDate", "createdAt"]) - recordSortTime(b, ["saleDate", "createdAt"]))
    .map((sale) => ({
      date: formatRecordDate(sale, ["saleDate", "createdAt"], locale),
      net: (Number(sale.total) || 0) - (Number(sale.refundedAmount) || 0),
    })), [salesForMetrics, locale]);

  const groupedReturns = useMemo(() => {
    const groups = new Map();
    filteredReturns.forEach((refund) => {
      const groupId = refund.returnId || refund.id;
      if (!groups.has(groupId)) {
        groups.set(groupId, {
          id: groupId,
          invoiceId: refund.invoiceId || refund.invoiceNumber || refund.invoiceDocId,
          branchName: refund.branchName,
          employeeName: refund.employeeName || refund.performedByName,
          refundDate: refund.refundDate || refund.createdAt,
          items: [],
          amount: 0,
        });
      }
      const group = groups.get(groupId);
      group.items.push(refund);
      group.amount += getReturnItemAmount(refund);
      group.branchName ||= refund.branchName;
      group.employeeName ||= refund.employeeName || refund.performedByName;
    });
    return [...groups.values()].sort((a, b) => recordSortTime(b, ["refundDate", "createdAt"]) - recordSortTime(a, ["refundDate", "createdAt"]));
  }, [filteredReturns]);

  // Preserve the profile's existing classification basis: filtered net spend plus
  // the customer's stored order count. The shared helper keeps the same thresholds.
  const tier = resolveCustomerTier({ ...(customer || {}), totalSpent: metrics.netSpent });
  const lastPurchaseBusinessDate = normalizeBusinessDateKey(customer?.lastPurchaseBusinessDate)
    || getBusinessDateKey(customer?.lastPurchase);
  const lastPurchaseDay = businessDateKeyToUtcDate(lastPurchaseBusinessDate);
  const todayBusinessDay = businessDateKeyToUtcDate(getBusinessDateKey());
  const lastVisitDays = lastPurchaseDay && todayBusinessDay
    ? Math.max(0, Math.floor((todayBusinessDay.getTime() - lastPurchaseDay.getTime()) / 86400000))
    : null;
  const phoneDigits = String(customer?.phone || "").replace(/\D/g, "");
  const whatsappPhone = phoneDigits.startsWith("0") ? `20${phoneDigits.slice(1)}` : phoneDigits;

  if (!isOwner) return null;

  if (loading) {
    return (
      <div className="aps-customer-profile-loading" dir={lang === "ar" ? "rtl" : "ltr"}>
        <div className="aps-customer-profile-skeleton aps-customer-profile-skeleton-hero" />
        <div className="aps-customer-profile-skeleton-row">
          {Array.from({ length: 4 }, (_, index) => <div className="aps-customer-profile-skeleton" key={index} />)}
        </div>
        <div className="aps-customer-profile-skeleton aps-customer-profile-skeleton-body" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="aps-customer-profile-empty" dir={lang === "ar" ? "rtl" : "ltr"}>
        <UserRound size={27} />
        <h2>{t("common.notFound")}</h2>
        <button type="button" onClick={() => navigate("/customers")}>{tt("العودة إلى العملاء", "Back to customers")}</button>
      </div>
    );
  }

  return (
    <main className="aps-customer-profile" dir={lang === "ar" ? "rtl" : "ltr"}>
      <button type="button" className="aps-customer-back" onClick={() => navigate("/customers")}>
        <ArrowLeft size={16} />
        {tt("كل العملاء", "All customers")}
      </button>

      <section className="aps-customer-profile-hero">
        <div className="aps-customer-profile-identity">
          <div className={`aps-customer-profile-avatar tier-${tier.key}`}>{getInitials(customer.name)}</div>
          <div className="aps-customer-profile-name-wrap">
            <div className="aps-customer-profile-kicker"><Sparkles size={13} />{tt("ملف العميل", "CUSTOMER PROFILE")}</div>
            <div className="aps-customer-profile-title-row">
              <h1>{customer.name || t("customer.noName")}</h1>
              <span className={`aps-customer-tier tier-${tier.key}`}>
                <span className="aps-customer-tier-dot" />
                {t(`customer.${tier.key}`)}
              </span>
            </div>
            <div className="aps-customer-profile-contact">
              <span><UserRound size={14} />{customer.phone || "—"}</span>
              {customer.email && <span>{customer.email}</span>}
            </div>
          </div>
        </div>
        <div className="aps-customer-profile-actions">
          {whatsappPhone && (
            <a
              className="aps-customer-whatsapp"
              href={`https://wa.me/${whatsappPhone}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} />
              {t("customer.whatsapp")}
            </a>
          )}
          <div className="aps-customer-profile-visit">
            <CalendarDays size={15} />
            <span>{t("customer.lastVisit")}</span>
            <strong>{lastPurchaseDay ? lastPurchaseDay.toLocaleDateString(locale, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }) : "—"}</strong>
          </div>
        </div>
      </section>

      <section className="aps-customer-profile-stats">
        <article className="aps-profile-stat-card">
          <span className="aps-profile-stat-icon"><Wallet size={17} /></span>
          <span className="aps-profile-stat-label">{t("customer.grossRevenue")}</span>
          <strong>{formatMoney(metrics.grossRevenue, lang)}</strong>
        </article>
        <article className="aps-profile-stat-card">
          <span className="aps-profile-stat-icon"><ShoppingBag size={17} /></span>
          <span className="aps-profile-stat-label">{t("customer.orders")}</span>
          <strong>{formatInteger(filteredSales.length, locale)}</strong>
        </article>
        <article className="aps-profile-stat-card is-refund">
          <span className="aps-profile-stat-icon"><RotateCcw size={17} /></span>
          <span className="aps-profile-stat-label">{t("customer.refunded")}</span>
          <strong>{formatMoney(metrics.refundedAmount, lang)}</strong>
        </article>
        <article className="aps-profile-stat-card is-net">
          <span className="aps-profile-stat-icon"><TrendingUp size={17} /></span>
          <span className="aps-profile-stat-label">{t("customer.netSpending")}</span>
          <strong>{formatMoney(metrics.netSpent, lang)}</strong>
        </article>
      </section>

      <section className="aps-customer-profile-controls">
        <div className="aps-customer-profile-section-title">
          <div>
            <h2>{tt("النشاط وسجل العميل", "Customer activity")}</h2>
            <p>{tt("استعرض المشتريات والمرتجعات خلال فترة محددة.", "Review purchases and refunds within a selected period.")}</p>
          </div>
          <div className="aps-customer-date-filters">
            <label>
              <span>{tt("من", "From")}</span>
              <input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} />
            </label>
            <label>
              <span>{tt("إلى", "To")}</span>
              <input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} />
            </label>
            {(fromDate || toDate) && (
              <button type="button" className="aps-customer-clear-dates" onClick={() => { setFromDate(""); setToDate(""); }} aria-label={tt("مسح الفترة", "Clear date range")}>
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <nav className="aps-customer-profile-tabs" aria-label={tt("أقسام ملف العميل", "Customer profile sections")}>
          <button type="button" className={activeTab === "overview" ? "is-active" : ""} onClick={() => setActiveTab("overview")}>
            <Sparkles size={15} />{tt("نظرة عامة", "Overview")}
          </button>
          <button type="button" className={activeTab === "purchases" ? "is-active" : ""} onClick={() => setActiveTab("purchases")}>
            <ReceiptText size={15} />{t("customer.purchases")}<span>{formatInteger(filteredSales.length, lang)}</span>
          </button>
          <button type="button" className={activeTab === "returns" ? "is-active" : ""} onClick={() => setActiveTab("returns")}>
            <RotateCcw size={15} />{tt("المرتجعات", "Returns")}<span>{formatInteger(filteredReturns.length, lang)}</span>
          </button>
        </nav>
      </section>

      {activeTab === "overview" && (
        <section className="aps-customer-overview-layout">
          <div className="aps-customer-overview-main-column">
            <article className="aps-profile-panel aps-profile-chart-panel">
              <div className="aps-profile-panel-heading">
                <div>
                  <h3>{t("reports.spendingTrend")}</h3>
                  <p>{tt("صافي قيمة الفواتير حسب تاريخ البيع.", "Net invoice value over the selected period.")}</p>
                </div>
                <span className="aps-profile-panel-icon"><TrendingUp size={17} /></span>
              </div>
              {chartData.length === 0 ? (
                <div className="aps-profile-inline-empty">{t("common.noData")}</div>
              ) : (
                <DeferredChart
                  component={CustomerSpendingChart}
                  className="aps-profile-chart-wrap"
                  data={chartData}
                  locale={locale}
                  formatMoney={formatMoney}
                  netLabel={tt("الصافي", "Net amount")}
                  fallbackLabel={tt("جاري تحميل الرسم البياني...", "Loading chart…")}
                />
              )}
            </article>

            <article className="aps-profile-panel">
              <div className="aps-profile-panel-heading">
                <div>
                  <h3>{t("reports.topProducts")}</h3>
                  <p>{tt("أكثر المنتجات شراءً حسب الكمية.", "Most purchased products by quantity.")}</p>
                </div>
                <span className="aps-profile-panel-icon"><Package size={17} /></span>
              </div>
              {topProducts.length === 0 ? (
                <div className="aps-profile-inline-empty">{t("common.noData")}</div>
              ) : (
                <div className="aps-profile-top-products">
                  {topProducts.map(([name, quantity], index) => (
                    <div className="aps-profile-product-row" key={name}>
                      <span className="aps-profile-product-rank">{index + 1}</span>
                      <span className="aps-profile-product-name">{name}</span>
                      <strong>{formatInteger(quantity, locale)} <small>{t("common.qty")}</small></strong>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </div>

          <aside className="aps-customer-overview-side-column">
            <article className="aps-profile-panel aps-profile-notes-panel">
              <div className="aps-profile-panel-heading">
                <div>
                  <h3>{t("customer.notesTags")}</h3>
                  <p>{tt("ملاحظات داخلية تساعد فريقك على خدمة العميل.", "Internal notes to help your team serve this customer.")}</p>
                </div>
                <span className="aps-profile-panel-icon"><FileText size={17} /></span>
              </div>
              <textarea
                value={customer.notes || ""}
                onChange={(event) => setCustomer((previous) => ({ ...previous, notes: event.target.value }))}
                placeholder={t("customer.addCustomerNotes")}
                rows={5}
              />
              <div className="aps-profile-tag-input">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(event) => setTagInput(event.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addTag(); } }}
                  placeholder={t("customer.addTag")}
                />
                <button type="button" onClick={addTag} disabled={!tagInput.trim()} aria-label={t("common.add")}>
                  <Plus size={16} />
                </button>
              </div>
              <div className="aps-profile-tags">
                {(customer.tags || []).map((tag) => (
                  <span className="aps-profile-tag" key={tag}>
                    <Tag size={12} />{tag}
                    <button type="button" onClick={() => removeTag(tag)} aria-label={`${tt("حذف", "Remove")} ${tag}`}><X size={12} /></button>
                  </span>
                ))}
                {(customer.tags || []).length === 0 && <span className="aps-profile-no-tags">{tt("لا توجد تصنيفات إضافية", "No additional tags")}</span>}
              </div>
              <AsyncActionButton type="button" className="aps-profile-save-notes" onClick={saveCustomerNotes}>
                <Save size={15} />{t("customer.saveNotes")}
              </AsyncActionButton>
            </article>

            <article className="aps-profile-panel aps-profile-loyalty-panel">
              <div className="aps-profile-loyalty-top">
                <span className="aps-profile-panel-icon"><Sparkles size={17} /></span>
                <span>{tt("حالة العميل", "Customer status")}</span>
              </div>
              <div className="aps-profile-loyalty-tier">
                <strong>{t(`customer.${tier.key}`)}</strong>
                <span className={`aps-customer-tier tier-${tier.key}`}><span className="aps-customer-tier-dot" />{t(`customer.${tier.key}`)}</span>
              </div>
              <div className="aps-profile-loyalty-detail">
                <Clock3 size={14} />
                {lastVisitDays === null
                  ? tt("لا يوجد تاريخ زيارة مسجل", "No visit date recorded")
                  : lastVisitDays > 30
                    ? tt(`آخر زيارة منذ ${lastVisitDays} يوم`, `Last visit ${lastVisitDays} days ago`)
                    : tt("عميل زارنا مؤخرًا", "Recently active customer")}
              </div>
              {lastVisitDays !== null && lastVisitDays > 30 && (
                <div className="aps-profile-inactive-hint">{t("customer.inactive")}</div>
              )}
              <div className="aps-profile-average-row">
                <span>{t("customer.avgOrder")}</span>
                <strong>{formatMoney(Math.round(metrics.avgSpend), lang)}</strong>
              </div>
            </article>
          </aside>
        </section>
      )}

      {activeTab === "purchases" && (
        <section className="aps-profile-panel aps-profile-history-panel">
          <div className="aps-profile-panel-heading">
            <div>
              <h3>{t("customer.purchases")}</h3>
              <p>{tt("كل فواتير العميل وتفاصيل المنتجات داخل كل فاتورة.", "Customer invoices and the products recorded in each purchase.")}</p>
            </div>
            <span className="aps-profile-panel-icon"><ShoppingBag size={17} /></span>
          </div>
          {filteredSales.length === 0 ? (
            <div className="aps-profile-history-empty"><ShoppingBag size={22} /><strong>{t("customer.noPurchases")}</strong></div>
          ) : (
            <div className="aps-profile-history-list">
              {[...filteredSales]
                .sort((a, b) => recordSortTime(b, ["saleDate", "createdAt"]) - recordSortTime(a, ["saleDate", "createdAt"]))
                .map((sale) => {
                  const isOpen = openInvoiceId === sale.id;
                  const cancelled = isCancelledInvoice(sale);
                  const saleNet = (Number(sale.total) || 0) - (Number(sale.refundedAmount) || 0);
                  return (
                    <article className={`aps-profile-history-card${isOpen ? " is-open" : ""}`} key={sale.id}>
                      <button type="button" className="aps-profile-history-trigger" onClick={() => setOpenInvoiceId(isOpen ? null : sale.id)} aria-expanded={isOpen}>
                        <span className="aps-profile-history-leading"><ReceiptText size={17} /></span>
                        <span className="aps-profile-history-main">
                          <strong>{sale.invoiceNumber || t("common.notAvailable")}</strong>
                          <small>{sale.branchName || t("common.unknown")} · {formatRecordDate(sale, ["saleDate", "createdAt"], locale)}</small>
                        </span>
                        <span className="aps-profile-history-value">
                          <strong>{formatMoney(saleNet, lang)}</strong>
                          {cancelled && <small className="is-cancelled">{tt("ملغاة", "Cancelled")}</small>}
                          {!cancelled && sale.refundedAmount > 0 && <small className="is-refunded">{tt("تم استرداد", "Refunded")} {formatMoney(sale.refundedAmount, lang)}</small>}
                        </span>
                        <span className="aps-profile-history-chevron">{isOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}</span>
                      </button>
                      {isOpen && (
                        <div className="aps-profile-purchase-details">
                          <div className="aps-profile-purchase-meta">
                            <span><UserRound size={13} />{sale.employeeName || t("common.unknown")}</span>
                            <span><Wallet size={13} />{sale.paymentMethod ? t(`payment.${sale.paymentMethod}`) : "—"}</span>
                          </div>
                          {(sale.items || []).map((item, index) => (
                            <div className="aps-profile-purchase-item" key={`${sale.id}-${index}`}>
                              <div>
                                <strong>{item.name || t("common.unknown")}</strong>
                                <small>{localizeProductCategory(item.containerName || item.containerType || item.container, t)}{item.size ? ` · ${item.size}` : ""}</small>
                              </div>
                              <span>{formatInteger(Number(item.qty) || 0, lang)} × {formatMoney(item.price, lang)}</span>
                            </div>
                          ))}
                          {(sale.items || []).length === 0 && <span className="aps-profile-no-tags">{t("common.noData")}</span>}
                        </div>
                      )}
                    </article>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {activeTab === "returns" && (
        <section className="aps-profile-panel aps-profile-history-panel">
          <div className="aps-profile-panel-heading">
            <div>
              <h3>{tt("سجل المرتجعات", "Return history")}</h3>
              <p>{tt("عمليات الاسترداد المرتبطة بفواتير هذا العميل.", "Refund transactions linked to this customer's invoices.")}</p>
            </div>
            <span className="aps-profile-panel-icon is-refund"><RotateCcw size={17} /></span>
          </div>
          {returnsLoading ? (
            <div className="aps-profile-history-empty">{t("common.loading")}</div>
          ) : returnsError ? (
            <div className="aps-profile-history-empty is-error">
              <RotateCcw size={22} />
              <strong>{tt("تعذر تحميل سجل المرتجعات", "Unable to load return history")}</strong>
              <small>{tt("لم يتم تغيير أي بيانات. حاول تحديث الصفحة.", "No data was changed. Try refreshing the page.")}</small>
            </div>
          ) : groupedReturns.length === 0 ? (
            <div className="aps-profile-history-empty"><RotateCcw size={22} /><strong>{tt("لا توجد مرتجعات مسجلة", "No returns recorded")}</strong></div>
          ) : (
            <div className="aps-profile-returns-list">
              {groupedReturns.map((group) => (
                <article className="aps-profile-return-card" key={group.id}>
                  <div className="aps-profile-return-header">
                    <div className="aps-profile-return-title">
                      <span><RotateCcw size={16} /></span>
                      <div>
                        <strong>{group.invoiceId || tt("فاتورة غير محددة", "Invoice not specified")}</strong>
                        <small>{formatRecordDate({ refundDate: group.refundDate }, ["refundDate"], locale)}</small>
                      </div>
                    </div>
                    <strong className="aps-profile-return-amount">−{formatMoney(group.amount, lang)}</strong>
                  </div>
                  <div className="aps-profile-return-meta">
                    {group.branchName && <span>{group.branchName}</span>}
                    {group.employeeName && <span>{tt("بواسطة", "By")} {group.employeeName}</span>}
                    <span>{formatInteger(group.items.length, lang)} {tt("صنف", "items")}</span>
                  </div>
                  <div className="aps-profile-return-items">
                    {group.items.map((item, index) => (
                      <div className="aps-profile-return-item" key={item.id || `${group.id}-${index}`}>
                        <span>{item.productName || item.name || t("common.unknown")}</span>
                        <small>{formatInteger(Number(item.quantity) || 0, lang)}{String(item.container || item.containerType || "").toLowerCase() === "oil" ? ` ${volumeUnitLabel(lang)}` : ` ${tt("قطعة", "pcs")}`}</small>
                        <strong>{formatMoney(getReturnItemAmount(item), lang)}</strong>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
