import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import {
  ArrowDownUp,
  ArrowUpRight,
  CalendarDays,
  Crown,
  Search,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { db } from "../firebaseDb";
import { useAuth } from "../store/useAuth";
import { useTranslate } from "../useTranslate";
import {
  businessDateKeyToUtcDate,
  getBusinessDateKey,
  normalizeBusinessDateKey,
} from "../utils/businessDay";
import { resolveCustomerTier } from "../features/customers/utils/customerTier";
import "./customers.css";

const TIER_FILTERS = ["all", "new", "loyal", "vip", "elite"];

function initials(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}

function customerLastVisit(customer, lang) {
  const key = normalizeBusinessDateKey(customer.lastPurchaseBusinessDate)
    || getBusinessDateKey(customer.lastPurchase);
  const date = businessDateKeyToUtcDate(key);
  return date
    ? date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" })
    : "—";
}

export default function Customers() {
  const { t, tt, lang } = useTranslate();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [activeTier, setActiveTier] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
  if (!isOwner) return undefined;

    const unsubscribe = onSnapshot(
      collection(db, "customers"),
      (snapshot) => {
        setCustomers(snapshot.docs.map((customerDoc) => ({
          id: customerDoc.id,
          ...customerDoc.data(),
        })));
        setLoading(false);
        setLoadError(false);
      },
      (error) => {
        console.error("Customers list error:", error);
        setLoading(false);
        setLoadError(true);
      },
    );

    return () => unsubscribe();
  }, [isOwner]);

  const tierCounts = useMemo(() => customers.reduce((counts, customer) => {
    const tier = resolveCustomerTier(customer).key;
    counts[tier] += 1;
    return counts;
  }, { new: 0, loyal: 0, vip: 0, elite: 0 }), [customers]);

  const filteredCustomers = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return customers
      .filter((customer) => {
        const matchesSearch = !normalizedSearch
          || String(customer.name || "").toLocaleLowerCase().includes(normalizedSearch)
          || String(customer.phone || "").includes(search.trim());
        const matchesTier = activeTier === "all"
          || resolveCustomerTier(customer).key === activeTier;
        return matchesSearch && matchesTier;
      })
      .sort((a, b) => {
        if (sortBy === "spent") return (Number(b.totalSpent) || 0) - (Number(a.totalSpent) || 0);
        if (sortBy === "orders") return (Number(b.ordersCount) || 0) - (Number(a.ordersCount) || 0);
        if (sortBy === "visit") {
          const aDate = normalizeBusinessDateKey(a.lastPurchaseBusinessDate) || getBusinessDateKey(a.lastPurchase);
          const bDate = normalizeBusinessDateKey(b.lastPurchaseBusinessDate) || getBusinessDateKey(b.lastPurchase);
          return String(bDate || "").localeCompare(String(aDate || ""));
        }
        return String(a.name || "").localeCompare(String(b.name || ""), lang === "ar" ? "ar" : "en");
      });
  }, [customers, search, activeTier, sortBy, lang]);

  if (!isOwner) return null;

  return (
    <main className="aps-customers-page" dir={lang === "ar" ? "rtl" : "ltr"}>
      <header className="aps-customers-heading">
        <div>
          <div className="aps-customers-eyebrow">
            <Sparkles size={14} />
            {tt("علاقات العملاء", "CUSTOMER RELATIONSHIPS")}
          </div>
          <h1>{t("customer.title")}</h1>
          <p>{tt("تابع قاعدة عملائك، وافهم شرائحهم، وارجع لتفاصيل كل عميل بسهولة.", "Manage your customer base, understand each segment, and open every relationship in one place.")}</p>
        </div>
        <div className="aps-customers-total-pill">
          <Users size={17} />
          <strong>{customers.length.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</strong>
          <span>{tt("عميل", "customers")}</span>
        </div>
      </header>

      <section className="aps-customers-overview" aria-label={tt("ملخص العملاء", "Customer overview")}>
        <article className="aps-customer-overview-card">
          <span className="aps-customer-overview-icon"><Crown size={18} /></span>
          <div>
            <span>{t("customer.vip")}</span>
            <strong>{tierCounts.vip.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</strong>
          </div>
        </article>
        <article className="aps-customer-overview-card">
          <span className="aps-customer-overview-icon"><Sparkles size={18} /></span>
          <div>
            <span>{t("customer.elite")}</span>
            <strong>{tierCounts.elite.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</strong>
          </div>
        </article>
        <article className="aps-customer-overview-card">
          <span className="aps-customer-overview-icon"><Sparkles size={18} /></span>
          <div>
            <span>{tt("العملاء الدائمون", "Loyal customers")}</span>
            <strong>{tierCounts.loyal.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</strong>
          </div>
        </article>
        <article className="aps-customer-overview-card">
          <span className="aps-customer-overview-icon"><Users size={18} /></span>
          <div>
            <span>{tt("عملاء جدد", "New customers")}</span>
            <strong>{tierCounts.new.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</strong>
          </div>
        </article>
      </section>

      <section className="aps-customers-workspace">
        <div className="aps-customers-toolbar">
          <label className="aps-customers-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("customer.searchCustomers")}
              aria-label={t("customer.searchCustomers")}
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label={tt("مسح البحث", "Clear search")}>
                <X size={15} />
              </button>
            )}
          </label>

          <label className="aps-customers-sort">
            <ArrowDownUp size={16} />
            <span>{tt("ترتيب حسب", "Sort by")}</span>
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="name">{lang === "ar" ? "أ–ي" : "A–Z"}</option>
              <option value="spent">{t("customer.mostSpending")}</option>
              <option value="orders">{t("customer.mostOrders")}</option>
              <option value="visit">{t("customer.latestVisit")}</option>
            </select>
          </label>
        </div>

        <div className="aps-customers-filter-row">
          <span className="aps-customers-filter-label">{tt("التصنيف", "Segment")}</span>
          <div className="aps-customers-tier-filters">
            {TIER_FILTERS.map((tier) => (
              <button
                type="button"
                key={tier}
                className={`aps-customer-filter-chip${activeTier === tier ? " is-active" : ""}`}
                aria-pressed={activeTier === tier}
                onClick={() => setActiveTier(tier)}
              >
                {tier === "all" ? tt("الكل", "All") : t(`customer.${tier}`)}
                {tier !== "all" && <span>{tierCounts[tier]}</span>}
              </button>
            ))}
          </div>
          <span className="aps-customers-result-count">
            {filteredCustomers.length.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} {tt("نتيجة", "results")}
          </span>
        </div>

        {loading ? (
          <div className="aps-customers-state-grid" aria-live="polite">
            {Array.from({ length: 6 }, (_, index) => <div className="aps-customer-skeleton" key={index} />)}
          </div>
        ) : loadError ? (
          <div className="aps-customers-empty-state">
            <span className="aps-customers-empty-icon"><Users size={24} /></span>
            <h3>{tt("تعذر تحميل العملاء", "Unable to load customers")}</h3>
            <p>{tt("راجع اتصالك أو صلاحيات الوصول ثم حاول مرة أخرى.", "Check your connection or access permissions, then try again.")}</p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="aps-customers-empty-state">
            <span className="aps-customers-empty-icon"><Search size={24} /></span>
            <h3>{tt("لا توجد نتائج مطابقة", "No matching customers")}</h3>
            <p>{tt("جرّب البحث برقم مختلف أو غيّر تصنيف العملاء.", "Try another name or phone number, or choose a different segment.")}</p>
            {(search || activeTier !== "all") && (
              <button type="button" className="aps-customers-reset" onClick={() => { setSearch(""); setActiveTier("all"); }}>
                {tt("مسح الفلاتر", "Clear filters")}
              </button>
            )}
          </div>
        ) : (
          <div className="aps-customers-grid">
            {filteredCustomers.map((customer) => {
              const tier = resolveCustomerTier(customer);
              return (
                <button
                  type="button"
                  key={customer.id}
                  className="aps-customer-card"
                  onClick={() => navigate(`/customers/${customer.id}`)}
                  aria-label={`${tt("فتح ملف العميل", "Open customer profile")}: ${customer.name || t("common.unknown")}`}
                >
                  <div className="aps-customer-card-top">
                    <span className={`aps-customer-avatar tier-${tier.key}`}>{initials(customer.name)}</span>
                    <span className={`aps-customer-tier tier-${tier.key}`}>
                      <span className="aps-customer-tier-dot" />
                      {t(`customer.${tier.key}`)}
                    </span>
                    <span className="aps-customer-open-icon"><ArrowUpRight size={16} /></span>
                  </div>

                  <div className="aps-customer-card-identity">
                    <h3>{customer.name || t("common.unknown")}</h3>
                    <span>{customer.phone || "—"}</span>
                  </div>

                  <div className="aps-customer-card-metrics">
                    <div>
                      <span>{t("customer.totalSpent")}</span>
                      <strong>{(Number(customer.totalSpent) || 0).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} <small>{t("common.currency")}</small></strong>
                    </div>
                    <div>
                      <span>{t("customer.orders")}</span>
                      <strong>{(Number(customer.ordersCount) || 0).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</strong>
                    </div>
                  </div>

                  <div className="aps-customer-card-footer">
                    <span><CalendarDays size={14} />{t("customer.lastVisit")}</span>
                    <strong>{customerLastVisit(customer, lang)}</strong>
                  </div>
                  <div className="aps-customer-card-refunded">
                    <span><RotateCcw size={12} />{t("customer.refunded")}</span>
                    <strong>{(Number(customer.totalRefunded) || 0).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} {t("common.currency")}</strong>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
