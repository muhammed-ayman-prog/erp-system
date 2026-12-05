import { formatInteger } from "../../../../utils/numberFormat";
import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  History,
  Package,
  PencilLine,
  UserRound,
} from "lucide-react";

import AppButton from "../../../../components/ui/AppButton";
import { theme } from "../../../../theme";
import { useTranslate } from "../../../../useTranslate";
import { getRecordBusinessDate, businessDateKeyToUtcDate } from "../../../../utils/businessDay";
import UndoButton from "./UndoButton";
import PurchaseEditForm from "./PurchaseEditForm";
import usePurchaseStockDetails from "../hooks/usePurchaseStockDetails";
import usePurchaseAuditHistory from "../hooks/usePurchaseAuditHistory";

function getDateValue(value) {
  if (typeof value?.toDate === "function") return value.toDate();
  if (typeof value?.seconds === "number") return new Date(value.seconds * 1000);
  if (value instanceof Date) return value;
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
}

function formatTimestamp(value, locale) {
  const date = getDateValue(value);
  if (!date) return "—";
  return date.toLocaleString(locale, {
    timeZone: "Africa/Cairo",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getMovementPresentation(movement, t) {
  if (movement.type === "purchase_edit_increase") {
    return { label: t("purchaseMovement.editIncrease"), sign: "+", color: "var(--aps-success)", Icon: ArrowUpRight };
  }
  if (movement.type === "purchase_edit_decrease") {
    return { label: t("purchaseMovement.editDecrease"), sign: "−", color: "var(--aps-danger)", Icon: ArrowDownRight };
  }
  if (movement.type === "undo_purchase" || movement.type === "purchase_undo") {
    return { label: t("purchaseMovement.undoMovement"), sign: "−", color: "var(--aps-danger)", Icon: ArrowDownRight };
  }
  return { label: t("purchaseMovement.purchaseMovement"), sign: "+", color: "var(--aps-success)", Icon: ArrowUpRight };
}

function getAuditChangeLabel(changeType, t) {
  if (changeType === "added") return t("purchaseHistory.itemAdded");
  if (changeType === "removed") return t("purchaseHistory.itemRemoved");
  return t("purchaseHistory.quantityChanged");
}

export default function PurchaseDetails({ purchase, productsMap = {}, onPurchaseUpdated }) {
  const { t, lang } = useTranslate();
  const [editing, setEditing] = useState(false);
  const [auditReloadKey, setAuditReloadKey] = useState(0);
  const [movementsReloadKey, setMovementsReloadKey] = useState(0);
  const locale = lang === "ar" ? "ar-EG" : "en-US";
  const {
    movements,
    loading: movementsLoading,
    error: movementsError,
    unavailable: movementsUnavailable,
  } = usePurchaseStockDetails(purchase?.id, purchase?.branchId, movementsReloadKey);
  const {
    entries: auditEntries,
    loading: auditLoading,
    error: auditError,
  } = usePurchaseAuditHistory(purchase?.id, auditReloadKey);

  const items = Array.isArray(purchase?.items) ? purchase.items : [];
  const totalQuantity = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const businessDateKey = getRecordBusinessDate(purchase, ["createdAt"]);
  const businessDate = businessDateKeyToUtcDate(businessDateKey);
  const dateLabel = businessDate
    ? businessDate.toLocaleDateString(locale, { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })
    : formatTimestamp(purchase.createdAt, locale);

  const handleEditSaved = ({ items: nextItems, version, updatedAt }) => {
    onPurchaseUpdated?.({
      ...purchase,
      items: nextItems,
      version,
      updatedAt: updatedAt || new Date(),
      editCount: Number(purchase.editCount || 0) + 1,
    });
    setEditing(false);
    setAuditReloadKey((current) => current + 1);
    setMovementsReloadKey((current) => current + 1);
  };

  const handleUndoSuccess = () => {
    onPurchaseUpdated?.({ ...purchase, undone: true });
    setMovementsReloadKey((current) => current + 1);
  };

  if (editing) {
    return (
      <PurchaseEditForm
        purchase={purchase}
        productsMap={productsMap}
        onCancel={() => setEditing(false)}
        onSaved={handleEditSaved}
      />
    );
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <div style={{ width: 44, height: 44, display: "grid", placeItems: "center", borderRadius: 14, background: theme.colors.primarySoft, color: theme.colors.primary, flexShrink: 0 }}>
            <Package size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 850, color: theme.colors.text }}>{t("stockEntry.invoiceItems")}</div>
            <div style={{ marginTop: 3, fontSize: 12, color: theme.colors.textSecondary }}>{t("stockEntry.invoiceItemsSubtitle")}</div>
          </div>
        </div>
        {!purchase.undone && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <AppButton variant="outlinePrimary" onClick={() => setEditing(true)} startIcon={<PencilLine size={16} />}>
              {t("stockEntry.editPurchase")}
            </AppButton>
            <UndoButton
              purchase={purchase}
              compact
              onUndoSuccess={handleUndoSuccess}
            />
          </div>
        )}
      </section>

      {purchase.undone && (
        <div style={{ display: "flex", alignItems: "center", gap: 9, padding: 13, borderRadius: 13, background: "var(--aps-success-soft)", color: "var(--aps-success)", fontWeight: 750, fontSize: 13 }}>
          <CheckCircle2 size={18} />
          {t("purchaseHistory.undoneMessage")}
        </div>
      )}

      <div className="purchase-invoice-meta-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
        <div style={{ padding: 13, borderRadius: 14, border: `1px solid ${theme.colors.border}`, background: theme.colors.card }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, color: theme.colors.textSecondary, fontSize: 11, fontWeight: 700 }}><CalendarDays size={14} />{t("common.date")}</div>
          <strong style={{ display: "block", marginTop: 8, fontSize: 13, color: theme.colors.text }}>{dateLabel}</strong>
        </div>
        <div style={{ padding: 13, borderRadius: 14, border: `1px solid ${theme.colors.border}`, background: theme.colors.card }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, color: theme.colors.textSecondary, fontSize: 11, fontWeight: 700 }}><UserRound size={14} />{t("common.user")}</div>
          <strong style={{ display: "block", marginTop: 8, fontSize: 13, color: theme.colors.text }}>{purchase.userName || purchase.userId || "—"}</strong>
        </div>
        <div style={{ padding: 13, borderRadius: 14, border: `1px solid ${theme.colors.border}`, background: theme.colors.card }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, color: theme.colors.textSecondary, fontSize: 11, fontWeight: 700 }}><Clock3 size={14} />{t("purchaseHistory.lastUpdated")}</div>
          <strong style={{ display: "block", marginTop: 8, fontSize: 13, color: theme.colors.text }}>{purchase.updatedAt ? formatTimestamp(purchase.updatedAt, locale) : t("purchaseHistory.notEdited")}</strong>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
        <div style={{ padding: 15, borderRadius: 15, background: theme.colors.cardSoft, border: `1px solid ${theme.colors.border}` }}>
          <div style={{ color: theme.colors.textSecondary, fontSize: 12, fontWeight: 650 }}>{t("purchaseHistory.totalItems")}</div>
          <div style={{ color: theme.colors.text, fontSize: 23, fontWeight: 900, marginTop: 5 }}>{formatInteger(items.length, locale)}</div>
        </div>
        <div style={{ padding: 15, borderRadius: 15, background: theme.colors.primarySoft, border: `1px solid ${theme.colors.primaryBorder}` }}>
          <div style={{ color: theme.colors.textSecondary, fontSize: 12, fontWeight: 650 }}>{t("purchaseHistory.totalQuantity")}</div>
          <div style={{ color: theme.colors.primary, fontSize: 23, fontWeight: 900, marginTop: 5 }}>{formatInteger(totalQuantity, locale)}</div>
        </div>
      </div>

      <section style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 850, color: theme.colors.text }}>{t("stockEntry.invoiceItems")}</h3>
          <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>{formatInteger(items.length, locale)} {t("stockEntry.items")}</span>
        </div>
        <div style={{ border: `1px solid ${theme.colors.border}`, borderRadius: 14, overflow: "hidden", background: theme.colors.card }}>
          <div className="purchase-invoice-items-head" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 110px", gap: 12, padding: "11px 14px", background: theme.colors.cardSoft, color: theme.colors.textSecondary, fontSize: 11, fontWeight: 800 }}>
            <span>{t("common.product")}</span>
            <span style={{ textAlign: "center" }}>{t("common.quantity")}</span>
          </div>
          {items.map((item, index) => (
            <div key={item.productId || index} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 110px", alignItems: "center", gap: 12, padding: "12px 14px", borderTop: `1px solid ${theme.colors.border}` }}>
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: "block", color: theme.colors.text, fontSize: 13, overflowWrap: "anywhere" }}>{productsMap[item.productId]?.name || item.name || item.productId || "—"}</strong>
                <span style={{ display: "block", marginTop: 3, color: theme.colors.textSecondary, fontSize: 10 }}>{item.productId}</span>
              </div>
              <strong style={{ textAlign: "center", fontSize: 14, color: theme.colors.text }}>{formatInteger(Number(item.quantity || 0), locale)}</strong>
            </div>
          ))}
        </div>
      </section>

      <section style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <History size={18} color={theme.colors.primary} />
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 850, color: theme.colors.text }}>{t("purchaseHistory.editLogTitle")}</h3>
        </div>
        {auditLoading && <div style={{ color: theme.colors.textSecondary, fontSize: 13 }}>{t("common.loading")}</div>}
        {auditError && <div role="alert" style={{ color: "var(--aps-danger)", fontSize: 13 }}>{t("purchaseHistory.auditLoadFailed")}</div>}
        {!auditLoading && !auditError && auditEntries.length === 0 && (
          <div style={{ padding: 14, borderRadius: 12, background: theme.colors.cardSoft, color: theme.colors.textSecondary, fontSize: 13 }}>{t("purchaseHistory.noEdits")}</div>
        )}
        {auditEntries.map((entry) => {
          const details = entry.details || {};
          const productName = productsMap[details.productId]?.name || details.productId || "—";
          return (
            <article key={entry.id} style={{ padding: 13, borderRadius: 13, border: `1px solid ${theme.colors.border}`, background: theme.colors.card, display: "grid", gap: 9 }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: "block", fontSize: 13, color: theme.colors.text }}>{productName}</strong>
                  <span style={{ display: "inline-flex", marginTop: 5, padding: "3px 8px", borderRadius: 99, background: theme.colors.cardSoft, color: theme.colors.textSecondary, fontSize: 10, fontWeight: 750 }}>{getAuditChangeLabel(details.changeType, t)}</span>
                </div>
                <span style={{ color: theme.colors.textSecondary, fontSize: 11, whiteSpace: "nowrap" }}>{formatTimestamp(entry.createdAt, locale)}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 12, color: theme.colors.textSecondary }}>
                <span>{t("purchaseHistory.quantityBefore")}: <strong style={{ color: theme.colors.text }}>{formatInteger(Number(details.oldQuantity || 0), locale)}</strong></span>
                <span aria-hidden="true">→</span>
                <span>{t("purchaseHistory.quantityAfter")}: <strong style={{ color: theme.colors.text }}>{formatInteger(Number(details.newQuantity || 0), locale)}</strong></span>
                <span>{t("common.user")}: <strong style={{ color: theme.colors.text }}>{entry.performedByName || "—"}</strong></span>
              </div>
            </article>
          );
        })}
      </section>

      <section style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <Package size={18} color={theme.colors.primary} />
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 850, color: theme.colors.text }}>{t("purchaseMovement.stockMovements")}</h3>
        </div>
        {movementsLoading && <div style={{ color: theme.colors.textSecondary, fontSize: 13 }}>{t("common.loading")}</div>}
        {movementsError && <div role="alert" style={{ color: "var(--aps-danger)", fontSize: 13 }}>{t("purchaseMovement.timelineError")}</div>}
        {!movementsLoading && !movementsError && (movementsUnavailable || movements.length === 0) && (
          <div style={{ padding: 14, borderRadius: 12, background: theme.colors.cardSoft, color: theme.colors.textSecondary, fontSize: 13 }}>{t("purchaseMovement.movementDetailsUnavailable")}</div>
        )}
        {movements.map((movement) => {
          const presentation = getMovementPresentation(movement, t);
          const Icon = presentation.Icon;
          const productName = productsMap[movement.productId]?.name || movement.productName || movement.productId || "—";
          return (
            <article key={movement.id} style={{ display: "grid", gridTemplateColumns: "36px minmax(0, 1fr)", gap: 10, padding: 12, borderRadius: 13, border: `1px solid ${theme.colors.border}`, background: theme.colors.card }}>
              <div style={{ width: 34, height: 34, borderRadius: 11, display: "grid", placeItems: "center", color: presentation.color, background: "var(--aps-surface-soft)" }}><Icon size={17} /></div>
              <div style={{ minWidth: 0, display: "grid", gap: 5 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <strong style={{ color: theme.colors.text, fontSize: 13 }}>{productName}</strong>
                  <strong style={{ color: presentation.color, fontSize: 13 }}>{presentation.sign}{formatInteger(Math.abs(Number(movement.quantity || 0)), locale)}</strong>
                </div>
                <div style={{ color: theme.colors.textSecondary, fontSize: 11 }}>{presentation.label} · {movement.branchName || purchase.branchName || "—"} · {formatTimestamp(movement.createdAt, locale)}</div>
                <div style={{ color: theme.colors.textSecondary, fontSize: 11 }}>{t("purchaseMovement.beforeQuantity")}: {movement.before ?? "—"} · {t("purchaseMovement.afterQuantity")}: {movement.after ?? "—"} · {t("common.user")}: {movement.userName || "—"}</div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
