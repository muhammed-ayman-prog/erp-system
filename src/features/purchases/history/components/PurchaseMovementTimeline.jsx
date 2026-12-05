import { formatInteger } from "../../../../utils/numberFormat";
import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  Clock3,
  History,
  Package,
  Search,
  Store,
  UserRound,
  X,
} from "lucide-react";

import AsyncActionButton from "../../../../components/ui/AsyncActionButton";
import { useTranslate } from "../../../../useTranslate";
import { getRecordBusinessDate, businessDateKeyToUtcDate } from "../../../../utils/businessDay";
import usePurchaseMovements from "../hooks/usePurchaseMovements";

function hasRecordedNumber(value) {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
}

function formatNumber(value, locale) {
  if (!hasRecordedNumber(value)) return "—";
  return formatInteger(Number(value), locale);
}

function getTimestamp(value) {
  if (typeof value?.toDate === "function") return value.toDate();
  if (typeof value?.seconds === "number") return new Date(value.seconds * 1000);
  if (value) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function formatMovementDate(movement, locale) {
  const businessDate = getRecordBusinessDate(movement, ["createdAt"]);
  const date = businessDateKeyToUtcDate(businessDate);
  const timestamp = getTimestamp(movement?.createdAt);

  return {
    date: date ? date.toLocaleDateString(locale, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }) : "—",
    time: timestamp
      ? timestamp.toLocaleTimeString(locale, { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" })
      : "—",
  };
}

function isOutgoingMovement(movement) {
  return movement.type === "undo_purchase" ||
    movement.type === "purchase_undo" ||
    movement.type === "purchase_edit_decrease";
}

function MetaItem({ icon: Icon, label, value, className = "" }) {
  return (
    <div className={`pmt-meta-item ${className}`}>
      <span className="pmt-meta-icon" aria-hidden="true"><Icon size={14} /></span>
      <div className="pmt-meta-copy">
        <span className="pmt-meta-label">{label}</span>
        <strong className="pmt-meta-value" title={String(value || "")}>{value || "—"}</strong>
      </div>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, tone = "brand" }) {
  return (
    <div className={`pmt-summary-card is-${tone}`}>
      <span className="pmt-summary-icon" aria-hidden="true"><Icon size={18} /></span>
      <span className="pmt-summary-copy">
        <span className="pmt-summary-label">{label}</span>
        <strong className="pmt-summary-value">{value}</strong>
      </span>
    </div>
  );
}

export default function PurchaseMovementTimeline({ productsMap }) {
  const { t, lang } = useTranslate();
  const isRTL = lang === "ar";
  const locale = isRTL ? "ar-EG" : "en-US";
  const { movements, loading, loadingMore, error, hasMore, loadMore } = usePurchaseMovements();
  const [search, setSearch] = useState("");

  const filteredMovements = useMemo(() => {
    const term = search.trim().toLocaleLowerCase(locale);
    if (!term) return movements;

    return movements.filter((movement) => {
      const productName = productsMap?.[movement.productId]?.name || movement.productName || "";
      return [
        productName,
        movement.productId,
        movement.referenceId,
        movement.purchaseId,
        movement.branchName,
        movement.branchId,
        movement.userName,
        movement.userId,
      ].some((value) => String(value || "").toLocaleLowerCase(locale).includes(term));
    });
  }, [locale, movements, productsMap, search]);

  const summary = useMemo(() => filteredMovements.reduce((result, movement) => {
    const quantity = hasRecordedNumber(movement.quantity) ? Math.abs(Number(movement.quantity)) : 0;
    if (isOutgoingMovement(movement)) result.decreased += quantity;
    else result.increased += quantity;
    result.count += 1;
    return result;
  }, { count: 0, increased: 0, decreased: 0 }), [filteredMovements]);

  return (
    <section className="pmt-root" dir={isRTL ? "rtl" : "ltr"}>
      <div className="pmt-panel">
        <div className="pmt-heading">
          <div className="pmt-heading-main">
            <span className="pmt-heading-icon"><History size={21} /></span>
            <div className="pmt-heading-copy">
              <h2>{t("purchaseMovement.timeline")}</h2>
              <p>{t("purchaseMovement.timelineSubtitle")}</p>
            </div>
          </div>
          <span className="pmt-record-count">
            <History size={14} />
            {formatNumber(summary.count, locale)} {t("purchaseMovement.movementCount")}
          </span>
        </div>

        <div className="pmt-toolbar">
          <label className="pmt-search">
            <Search size={17} aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("common.search")}
              aria-label={t("common.search")}
            />
            {search && (
              <button type="button" className="pmt-clear-search" onClick={() => setSearch("")} aria-label={t("common.clear")}>
                <X size={15} />
              </button>
            )}
          </label>
          {search && (
            <span className="pmt-result-count">
              {formatNumber(filteredMovements.length, locale)} / {formatNumber(movements.length, locale)}
            </span>
          )}
        </div>

        <div className="pmt-summary-grid">
          <SummaryCard
            icon={History}
            label={t("purchaseMovement.movementCount")}
            value={formatNumber(summary.count, locale)}
            tone="brand"
          />
          <SummaryCard
            icon={ArrowUpRight}
            label={t("purchaseMovement.stockAdded")}
            value={`+${formatNumber(summary.increased, locale)}`}
            tone="success"
          />
          <SummaryCard
            icon={ArrowDownRight}
            label={t("purchaseMovement.stockDeducted")}
            value={`−${formatNumber(summary.decreased, locale)}`}
            tone="danger"
          />
        </div>
      </div>

      {error && (
        <div className="pmt-state pmt-state-error" role="alert">
          <span className="pmt-state-icon"><History size={19} /></span>
          <div>
            <strong>{t("purchaseMovement.timelineError")}</strong>
            <p>{t("purchaseMovement.timelineErrorHint")}</p>
          </div>
        </div>
      )}

      {loading && (
        <div className="pmt-loading-list" role="status" aria-label={t("common.loading")}>
          {[1, 2, 3].map((item) => (
            <div className="pmt-skeleton-card" key={item}>
              <span className="pmt-skeleton-line is-title" />
              <span className="pmt-skeleton-line" />
              <span className="pmt-skeleton-line is-short" />
            </div>
          ))}
        </div>
      )}

      {!loading && !error && filteredMovements.length === 0 && (
        <div className="pmt-empty-state">
          <span className="pmt-empty-icon"><Package size={24} /></span>
          <strong>{search ? t("purchaseMovement.noSearchResults") : t("purchaseMovement.noMovements")}</strong>
          <p>{search ? t("purchaseMovement.noSearchResultsHint") : t("purchaseMovement.noMovementsHint")}</p>
          {search && (
            <button type="button" onClick={() => setSearch("")} className="pmt-reset-search">
              {t("common.clear")}
            </button>
          )}
        </div>
      )}

      {!loading && !error && filteredMovements.length > 0 && (
        <div className="pmt-list" aria-label={t("purchaseMovement.timeline")}>
          {filteredMovements.map((movement) => {
            const isOut = isOutgoingMovement(movement);
            const isEditIncrease = movement.type === "purchase_edit_increase";
            const isEditDecrease = movement.type === "purchase_edit_decrease";
            const movementLabel = isEditIncrease
              ? t("purchaseMovement.editIncrease")
              : isEditDecrease
                ? t("purchaseMovement.editDecrease")
                : isOut
                  ? t("purchaseMovement.undoMovement")
                  : t("purchaseMovement.purchaseMovement");
            const MovementIcon = isOut ? ArrowDownRight : ArrowUpRight;
            const tone = isOut ? "danger" : "success";
            const quantity = hasRecordedNumber(movement.quantity)
              ? `${isOut ? "−" : "+"}${formatNumber(Math.abs(Number(movement.quantity)), locale)}`
              : t("purchaseMovement.unavailable");
            const productName = productsMap?.[movement.productId]?.name ||
              movement.productName || movement.productId || t("purchaseMovement.unavailable");
            const movementDate = formatMovementDate(movement, locale);
            const before = formatNumber(movement.before, locale);
            const after = formatNumber(movement.after, locale);
            const reference = movement.referenceId || movement.purchaseId || t("purchaseMovement.unavailable");

            return (
              <article className={`pmt-movement-card is-${tone}`} key={movement.id}>
                <div className="pmt-card-accent" aria-hidden="true" />
                <div className="pmt-card-main">
                  <div className="pmt-card-heading">
                    <div className="pmt-product-block">
                      <span className="pmt-product-icon"><Package size={19} /></span>
                      <div className="pmt-product-copy">
                        <h3>{productName}</h3>
                        <span className="pmt-product-id" title={movement.productId || ""}>
                          {movement.productId || t("purchaseMovement.unavailable")}
                        </span>
                      </div>
                    </div>

                    <div className="pmt-quantity-block">
                      <span className={`pmt-type-badge is-${tone}`}>
                        <MovementIcon size={14} />
                        {movementLabel}
                      </span>
                      <strong className={`pmt-quantity-value is-${tone}`}>{quantity}</strong>
                      <span className="pmt-quantity-caption">{t("common.quantity")}</span>
                    </div>
                  </div>

                  <div className="pmt-meta-grid">
                    <MetaItem icon={CalendarClock} label={t("common.date")} value={movementDate.date} />
                    <MetaItem icon={Clock3} label={t("purchaseMovement.time")} value={movementDate.time} />
                    <MetaItem icon={Store} label={t("common.branch")} value={movement.branchName || movement.branchId || t("purchaseMovement.unavailable")} />
                    <MetaItem icon={UserRound} label={t("common.user")} value={movement.userName || movement.userId || t("purchaseMovement.unavailable")} />
                  </div>

                  <div className="pmt-card-footer">
                    <div className="pmt-reference">
                      <span>{t("purchaseMovement.reference")}</span>
                      <strong title={reference}>{reference}</strong>
                    </div>
                    <div className="pmt-stock-transition" aria-label={`${t("purchaseMovement.beforeQuantity")}: ${before}; ${t("purchaseMovement.afterQuantity")}: ${after}`}>
                      <div className="pmt-stock-value">
                        <span>{t("purchaseMovement.beforeQuantity")}</span>
                        <strong>{before}</strong>
                      </div>
                      <ArrowLeftRight className="pmt-transition-icon" size={17} aria-hidden="true" />
                      <div className="pmt-stock-value is-current">
                        <span>{t("purchaseMovement.afterQuantity")}</span>
                        <strong>{after}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {hasMore && !loading && !error && (
        <div className="pmt-load-more-wrap">
          <AsyncActionButton type="button" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? t("common.loading") : t("purchaseMovement.loadMore")}
          </AsyncActionButton>
        </div>
      )}

      <style>{`
        .pmt-root { display: grid; gap: 16px; min-width: 0; color: var(--aps-text, #202833); }
        .pmt-panel { display: grid; gap: 16px; padding: 18px; border: 1px solid var(--aps-border, #e9e4da); border-radius: 18px; background: var(--aps-card, #fff); box-shadow: 0 8px 24px rgba(32,40,51,.035); }
        .pmt-heading { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
        .pmt-heading-main { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .pmt-heading-icon { width: 44px; height: 44px; flex: 0 0 44px; display: grid; place-items: center; border-radius: 13px; background: var(--aps-primary-soft, #fbf7f1); color: var(--aps-primary, #7a3609); }
        .pmt-heading-copy { min-width: 0; }
        .pmt-heading-copy h2 { margin: 0; color: var(--aps-text, #202833); font-size: 17px; line-height: 1.45; font-weight: 850; }
        .pmt-heading-copy p { margin: 4px 0 0; color: var(--aps-text-secondary, #5f6976); font-size: 12px; line-height: 1.7; }
        .pmt-record-count { display: inline-flex; align-items: center; gap: 7px; flex-shrink: 0; padding: 8px 11px; border: 1px solid var(--aps-border, #e9e4da); border-radius: 999px; background: var(--aps-surface-soft, #fcfaf6); color: var(--aps-text-secondary, #5f6976); font-size: 11px; font-weight: 750; }
        .pmt-toolbar { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .pmt-search { display: flex; align-items: center; gap: 10px; min-width: 0; width: 100%; height: 46px; padding: 0 13px; border: 1px solid var(--aps-border, #e9e4da); border-radius: 12px; background: var(--aps-input, #f8f6f2); color: var(--aps-text-secondary, #5f6976); transition: border-color .16s ease, box-shadow .16s ease, background .16s ease; }
        .pmt-search:focus-within { border-color: var(--aps-primary, #7a3609); background: var(--aps-card, #fff); box-shadow: 0 0 0 3px var(--aps-primary-ring, rgba(122,54,9,.12)); }
        .pmt-search input { width: 100%; min-width: 0; padding: 0; border: 0; outline: 0; background: transparent; color: var(--aps-text, #202833); font: inherit; font-size: 13px; }
        .pmt-search input::placeholder { color: var(--aps-text-muted, #89929d); }
        .pmt-clear-search { width: 29px; height: 29px; flex: 0 0 29px; display: grid; place-items: center; border: 0; border-radius: 8px; background: var(--aps-secondary, #f2eee8); color: var(--aps-text-secondary, #5f6976); cursor: pointer; }
        .pmt-result-count { flex-shrink: 0; color: var(--aps-text-secondary, #5f6976); font-size: 11px; font-weight: 700; direction: ltr; }
        .pmt-summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; }
        .pmt-summary-card { display: flex; align-items: center; gap: 11px; min-width: 0; padding: 12px 13px; border: 1px solid var(--aps-border, #e9e4da); border-radius: 13px; background: var(--aps-surface-soft, #fcfaf6); }
        .pmt-summary-icon { width: 37px; height: 37px; flex: 0 0 37px; display: grid; place-items: center; border-radius: 11px; background: var(--aps-primary-soft, #fbf7f1); color: var(--aps-primary, #7a3609); }
        .pmt-summary-copy { display: grid; gap: 3px; min-width: 0; }
        .pmt-summary-label { color: var(--aps-text-secondary, #5f6976); font-size: 10px; font-weight: 700; line-height: 1.45; }
        .pmt-summary-value { color: var(--aps-text, #202833); font-size: 17px; font-weight: 850; font-variant-numeric: tabular-nums; line-height: 1.2; }
        .pmt-summary-card.is-success .pmt-summary-icon { background: var(--aps-success-soft, #ecfdf3); color: var(--aps-success, #16804a); }
        .pmt-summary-card.is-success .pmt-summary-value { color: var(--aps-success, #16804a); }
        .pmt-summary-card.is-danger .pmt-summary-icon { background: var(--aps-danger-soft, #fef3f2); color: var(--aps-danger, #b42318); }
        .pmt-summary-card.is-danger .pmt-summary-value { color: var(--aps-danger, #b42318); }
        .pmt-list { display: grid; gap: 12px; position: relative; }
        .pmt-movement-card { display: grid; grid-template-columns: 4px minmax(0,1fr); overflow: hidden; border: 1px solid var(--aps-border, #e9e4da); border-radius: 16px; background: var(--aps-card, #fff); box-shadow: 0 5px 18px rgba(32,40,51,.035); transition: box-shadow .16s ease, border-color .16s ease, transform .16s ease; }
        .pmt-movement-card:hover { border-color: var(--aps-border-strong, #d7d1c7); box-shadow: 0 9px 26px rgba(32,40,51,.07); transform: translateY(-1px); }
        .pmt-card-accent { background: var(--aps-success, #16804a); }
        .pmt-movement-card.is-danger .pmt-card-accent { background: var(--aps-danger, #b42318); }
        .pmt-card-main { display: grid; gap: 14px; min-width: 0; padding: 15px 16px; }
        .pmt-card-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; min-width: 0; }
        .pmt-product-block { display: flex; align-items: center; gap: 11px; min-width: 0; }
        .pmt-product-icon { width: 40px; height: 40px; flex: 0 0 40px; display: grid; place-items: center; border-radius: 12px; background: var(--aps-primary-soft, #fbf7f1); color: var(--aps-primary, #7a3609); }
        .pmt-product-copy { min-width: 0; display: grid; gap: 4px; }
        .pmt-product-copy h3 { margin: 0; color: var(--aps-text, #202833); font-size: 14px; line-height: 1.5; font-weight: 850; overflow-wrap: anywhere; }
        .pmt-product-id { max-width: 100%; color: var(--aps-text-muted, #89929d); font-size: 10px; direction: ltr; text-align: start; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .pmt-quantity-block { display: grid; justify-items: end; gap: 4px; flex: 0 0 auto; }
        .pmt-type-badge { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; padding: 5px 8px; border-radius: 999px; font-size: 10px; font-weight: 800; line-height: 1.4; white-space: nowrap; }
        .pmt-type-badge.is-success { background: var(--aps-success-soft, #ecfdf3); color: var(--aps-success, #16804a); }
        .pmt-type-badge.is-danger { background: var(--aps-danger-soft, #fef3f2); color: var(--aps-danger, #b42318); }
        .pmt-quantity-value { font-size: 22px; line-height: 1.2; font-weight: 900; font-variant-numeric: tabular-nums; direction: ltr; }
        .pmt-quantity-value.is-success { color: var(--aps-success, #16804a); }
        .pmt-quantity-value.is-danger { color: var(--aps-danger, #b42318); }
        .pmt-quantity-caption { color: var(--aps-text-muted, #89929d); font-size: 10px; }
        .pmt-meta-grid { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; padding: 12px 0; border-top: 1px solid var(--aps-divider, #f1ede5); border-bottom: 1px solid var(--aps-divider, #f1ede5); }
        .pmt-meta-item { display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
        .pmt-meta-icon { display: grid; place-items: center; width: 28px; height: 28px; flex: 0 0 28px; border-radius: 9px; background: var(--aps-surface-soft, #fcfaf6); color: var(--aps-text-secondary, #5f6976); }
        .pmt-meta-copy { display: grid; gap: 3px; min-width: 0; }
        .pmt-meta-label { color: var(--aps-text-muted, #89929d); font-size: 10px; font-weight: 650; }
        .pmt-meta-value { color: var(--aps-text, #202833); font-size: 11px; font-weight: 750; line-height: 1.5; overflow-wrap: anywhere; }
        .pmt-card-footer { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-width: 0; }
        .pmt-reference { display: grid; gap: 4px; min-width: 0; }
        .pmt-reference span { color: var(--aps-text-muted, #89929d); font-size: 10px; }
        .pmt-reference strong { max-width: 260px; overflow: hidden; color: var(--aps-text-secondary, #5f6976); font-size: 10px; font-weight: 750; text-overflow: ellipsis; white-space: nowrap; direction: ltr; text-align: start; }
        .pmt-stock-transition { display: flex; align-items: center; gap: 10px; flex: 0 0 auto; padding: 8px 10px; border: 1px solid var(--aps-border, #e9e4da); border-radius: 11px; background: var(--aps-surface-soft, #fcfaf6); }
        .pmt-stock-value { display: grid; gap: 2px; min-width: 45px; }
        .pmt-stock-value span { color: var(--aps-text-muted, #89929d); font-size: 9px; white-space: nowrap; }
        .pmt-stock-value strong { color: var(--aps-text, #202833); font-size: 12px; font-weight: 850; font-variant-numeric: tabular-nums; }
        .pmt-stock-value.is-current strong { color: var(--aps-primary, #7a3609); }
        .pmt-transition-icon { flex: 0 0 auto; color: var(--aps-text-muted, #89929d); }
        .pmt-state, .pmt-empty-state { display: grid; justify-items: center; gap: 9px; padding: 34px 20px; border: 1px dashed var(--aps-border-strong, #d7d1c7); border-radius: 16px; background: var(--aps-card, #fff); text-align: center; }
        .pmt-state-error { grid-template-columns: auto minmax(0,1fr); justify-items: start; text-align: start; border-style: solid; border-color: var(--aps-danger-border, #fecdca); background: var(--aps-danger-soft, #fef3f2); color: var(--aps-danger, #b42318); }
        .pmt-state-icon, .pmt-empty-icon { width: 46px; height: 46px; display: grid; place-items: center; border-radius: 14px; background: var(--aps-primary-soft, #fbf7f1); color: var(--aps-primary, #7a3609); }
        .pmt-state-error .pmt-state-icon { background: rgba(180,35,24,.08); color: var(--aps-danger, #b42318); }
        .pmt-state strong, .pmt-empty-state strong { color: var(--aps-text, #202833); font-size: 13px; }
        .pmt-state p, .pmt-empty-state p { margin: 0; color: var(--aps-text-secondary, #5f6976); font-size: 11px; line-height: 1.7; }
        .pmt-reset-search { margin-top: 4px; padding: 8px 13px; border: 1px solid var(--aps-primary-border, #e9d2ba); border-radius: 9px; background: var(--aps-primary-soft, #fbf7f1); color: var(--aps-primary, #7a3609); font-size: 11px; font-weight: 800; cursor: pointer; }
        .pmt-loading-list { display: grid; gap: 12px; }
        .pmt-skeleton-card { display: grid; gap: 12px; padding: 18px; border: 1px solid var(--aps-border, #e9e4da); border-radius: 16px; background: var(--aps-card, #fff); }
        .pmt-skeleton-line { display: block; width: 60%; height: 11px; border-radius: 99px; background: linear-gradient(90deg, var(--aps-secondary, #f2eee8), var(--aps-card-soft, #fcfaf6), var(--aps-secondary, #f2eee8)); background-size: 200% 100%; animation: pmt-shimmer 1.25s ease-in-out infinite; }
        .pmt-skeleton-line.is-title { width: 38%; height: 16px; }
        .pmt-skeleton-line.is-short { width: 24%; }
        .pmt-load-more-wrap { display: flex; justify-content: center; padding-top: 3px; }
        @keyframes pmt-shimmer { to { background-position: -200% 0; } }
        @media (max-width: 900px) { .pmt-meta-grid { grid-template-columns: repeat(2, minmax(0,1fr)); } }
        @media (max-width: 620px) {
          .pmt-panel { padding: 13px; gap: 13px; border-radius: 15px; }
          .pmt-heading { align-items: flex-start; }
          .pmt-heading-icon { width: 40px; height: 40px; flex-basis: 40px; }
          .pmt-heading-copy h2 { font-size: 15px; }
          .pmt-heading-copy p { font-size: 10px; }
          .pmt-record-count { width: 100%; justify-content: center; }
          .pmt-summary-grid { grid-template-columns: 1fr; gap: 8px; }
          .pmt-summary-card { padding: 10px 11px; }
          .pmt-card-main { padding: 12px; gap: 12px; }
          .pmt-card-heading { align-items: flex-start; gap: 8px; }
          .pmt-product-icon { width: 35px; height: 35px; flex-basis: 35px; }
          .pmt-product-copy h3 { font-size: 12px; }
          .pmt-type-badge { white-space: normal; text-align: center; font-size: 9px; }
          .pmt-quantity-value { font-size: 19px; }
          .pmt-meta-grid { gap: 11px 8px; }
          .pmt-meta-value { font-size: 10px; }
          .pmt-card-footer { align-items: stretch; flex-direction: column; }
          .pmt-reference strong { max-width: 100%; }
          .pmt-stock-transition { justify-content: center; }
          .pmt-toolbar { align-items: stretch; flex-direction: column; }
          .pmt-result-count { text-align: end; }
        }
        @media (prefers-reduced-motion: reduce) {
          .pmt-skeleton-line { animation: none; }
          .pmt-movement-card, .pmt-search { transition: none; }
        }
      `}</style>
    </section>
  );
}
