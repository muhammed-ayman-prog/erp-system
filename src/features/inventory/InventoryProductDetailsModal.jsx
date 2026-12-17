import { useEffect } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarDays, FileText, Package, UserRound, X } from "lucide-react";
import AppModal from "../../components/ui/AppModal";
import { formatInteger } from "../../utils/numberFormat";
import { theme } from "../../theme";
import { useTranslate } from "../../useTranslate";

const movementLabel = (movement, tt) => {
  const labels = {
    purchase: tt("شراء", "Purchase"),
    purchaseEditIncrease: tt("تعديل مشتريات - زيادة", "Purchase edit - increase"),
    purchaseEditDecrease: tt("تعديل مشتريات - خصم", "Purchase edit - decrease"),
    purchaseUndo: tt("تراجع عن شراء", "Purchase undo"),
    sale: tt("مبيعات", "Sales"),
    waste: tt("هدر", "Waste"),
    return: tt("مرتجع", "Refund / Return"),
    exchangeReturn: tt("مرتجع استبدال", "Exchange return"),
    invoiceCancel: tt("إلغاء فاتورة", "Invoice cancellation"),
    reversal: tt("عكس حركة", "Transaction reversal"),
    transferIn: tt("تحويل وارد", "Transfer in"),
    transferOut: tt("تحويل منصرف", "Transfer out"),
    adjustmentIncrease: tt("تسوية بالزيادة", "Adjustment increase"),
    adjustmentDecrease: tt("تسوية بالخصم", "Adjustment decrease"),
    other: tt("حركة مخزون", "Stock movement"),
  };
  return labels[movement.label] || labels.other;
};

const wasteTypeLabel = (value, tt) => {
  const labels = {
    tester: tt("تستر", "Tester"),
    atasheh: tt("عتاشة", "Atasheh"),
    damage: tt("تالف", "Damaged"),
    other: tt("أخرى", "Other"),
  };
  return labels[value] || value;
};

function MovementRow({ movement, locale, lang, tt }) {
  const isIncoming = movement.direction === "IN";
  const Icon = isIncoming ? ArrowDownRight : ArrowUpRight;
  const date = movement.date
    ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(`${movement.date}T12:00:00Z`))
    : "—";
  const hasBeforeAfter = movement.before !== undefined && movement.before !== null && movement.after !== undefined && movement.after !== null;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0,1fr) auto",
        gap: 12,
        padding: "13px 14px",
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 14,
        background: theme.colors.card,
      }}
    >
      <div style={{ minWidth: 0, display: "grid", gap: 7 }}>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              borderRadius: 999,
              padding: "4px 8px",
              background: isIncoming ? "color-mix(in srgb, var(--aps-success) 10%, transparent)" : "color-mix(in srgb, var(--aps-danger) 10%, transparent)",
              color: isIncoming ? theme.colors.success : theme.colors.danger,
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            <Icon size={13} />
            {movementLabel(movement, tt)}
          </span>
          <span style={{ color: theme.colors.muted, fontSize: 11, display: "inline-flex", alignItems: "center", gap: 5 }}>
            <CalendarDays size={12} /> {date}
          </span>
        </div>

        {movement.wasteType && (
          <div style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
            {tt("نوع الهدر:", "Waste type:")} {wasteTypeLabel(movement.wasteType, tt)}
          </div>
        )}
        {movement.note && (
          <div style={{ color: theme.colors.textSecondary, fontSize: 12, overflowWrap: "anywhere" }}>
            {movement.note}
          </div>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", color: theme.colors.muted, fontSize: 11 }}>
          {movement.reference && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <FileText size={12} /> {movement.reference}
            </span>
          )}
          {movement.actor && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <UserRound size={12} /> {movement.actor}
            </span>
          )}
          {hasBeforeAfter && (
            <span>
              {tt("قبل:", "Before:")} {formatInteger(movement.before, locale)} · {tt("بعد:", "After:")} {formatInteger(movement.after, locale)}
            </span>
          )}
        </div>
      </div>

      <strong
        style={{
          alignSelf: "center",
          whiteSpace: "nowrap",
          color: isIncoming ? theme.colors.success : theme.colors.danger,
          fontSize: 18,
          fontVariantNumeric: "tabular-nums",
          direction: "ltr",
        }}
      >
        {isIncoming ? "+" : "−"}{formatInteger(movement.quantity, locale)}
      </strong>
    </div>
  );
}

function MovementSection({ title, movements, direction, lang, tt }) {
  const total = movements.reduce((sum, movement) => sum + movement.quantity, 0);
  const accent = direction === "IN" ? theme.colors.success : theme.colors.danger;
  const Icon = direction === "IN" ? ArrowDownRight : ArrowUpRight;

  return (
    <section style={{ minWidth: 0, display: "grid", alignContent: "start", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: theme.colors.text, fontWeight: 750 }}>
          <span style={{ display: "grid", placeItems: "center", width: 30, height: 30, borderRadius: 10, background: direction === "IN" ? "color-mix(in srgb, var(--aps-success) 10%, transparent)" : "color-mix(in srgb, var(--aps-danger) 10%, transparent)", color: accent }}>
            <Icon size={16} />
          </span>
          {title}
        </div>
        <strong style={{ color: accent, fontSize: 17, direction: "ltr", fontVariantNumeric: "tabular-nums" }}>
          {formatInteger(total, lang)}
        </strong>
      </div>
      {movements.length ? (
        <div style={{ display: "grid", gap: 8 }}>
          {movements.map((movement) => (
            <MovementRow key={movement.id} movement={movement} locale={lang} lang={lang} tt={tt} />
          ))}
        </div>
      ) : (
        <div style={{ padding: 22, textAlign: "center", borderRadius: 14, border: `1px dashed ${theme.colors.border}`, color: theme.colors.muted, fontSize: 13 }}>
          {tt("لا توجد حركات خلال الشهر المحدد", "No movements in the selected month")}
        </div>
      )}
    </section>
  );
}

export default function InventoryProductDetailsModal({ open, onClose, product, movements, monthKey }) {
  const { tt, lang } = useTranslate();
  const locale = lang === "ar" ? "ar" : "en";
  const incoming = movements?.incoming || [];
  const outgoing = movements?.outgoing || [];
  const incomingTotal = incoming.reduce((sum, item) => sum + item.quantity, 0);
  const outgoingTotal = outgoing.reduce((sum, item) => sum + item.quantity, 0);
  const wasteTotal = outgoing.filter((item) => item.label === "waste").reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!product) return null;

  const monthLabel = monthKey
    ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { month: "long", year: "numeric" })
        .format(new Date(`${monthKey}-15T12:00:00Z`))
    : "—";

  return (
    <AppModal open={open} onClose={onClose} width="980px">
      <div role="dialog" aria-modal="true" aria-labelledby="inventory-product-details-title" style={{ display: "grid", gap: 18 }} dir={lang === "ar" ? "rtl" : "ltr"}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: theme.colors.primary, fontSize: 12, fontWeight: 700 }}>
              <Package size={16} /> {tt("تفاصيل حركة المخزون", "Inventory movement details")}
            </div>
            <h2 id="inventory-product-details-title" style={{ margin: "6px 0 3px", color: theme.colors.text, fontSize: 21, overflowWrap: "anywhere" }}>{product.name}</h2>
            <div style={{ color: theme.colors.muted, fontSize: 12 }}>{monthLabel} · {tt("الرصيد الحالي:", "Current balance:")} {formatInteger(product.quantity, locale)}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tt("إغلاق", "Close")}
            style={{ width: 36, height: 36, flex: "0 0 36px", display: "grid", placeItems: "center", borderRadius: 11, border: `1px solid ${theme.colors.border}`, background: theme.colors.cardSoft, color: theme.colors.text, cursor: "pointer" }}
          >
            <X size={18} />
          </button>
        </header>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: 10 }}>
          {[
            { label: tt("الوارد", "Incoming"), value: incomingTotal, color: theme.colors.success },
            { label: tt("المنصرف", "Outgoing"), value: outgoingTotal, color: theme.colors.danger },
            { label: tt("الهدر من المنصرف", "Waste within outgoing"), value: wasteTotal, color: theme.colors.warning },
          ].map((card) => (
            <div key={card.label} style={{ padding: "13px 15px", border: `1px solid ${theme.colors.border}`, borderRadius: 14, background: theme.colors.cardSoft }}>
              <div style={{ color: theme.colors.textSecondary, fontSize: 12 }}>{card.label}</div>
              <strong style={{ display: "block", marginTop: 5, color: card.color, fontSize: 21, fontVariantNumeric: "tabular-nums" }}>{formatInteger(card.value, locale)}</strong>
            </div>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))", gap: 18, alignItems: "start" }}>
          <MovementSection title={tt("تفاصيل الوارد", "Incoming details")} movements={incoming} direction="IN" lang={locale} tt={tt} />
          <MovementSection title={tt("تفاصيل المنصرف", "Outgoing details")} movements={outgoing} direction="OUT" lang={locale} tt={tt} />
        </div>
      </div>
    </AppModal>
  );
}
