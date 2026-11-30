import AsyncActionButton from "../../../../components/ui/AsyncActionButton";
import { useMemo, useState } from "react";
import { useTranslate } from "../../../../useTranslate";
import usePurchaseMovements from "../hooks/usePurchaseMovements";
import { getRecordBusinessDate, businessDateKeyToUtcDate } from "../../../../utils/businessDay";

function formatDate(movement, locale) {
  const businessDate = getRecordBusinessDate(movement, ["createdAt"]);
  const date = businessDateKeyToUtcDate(businessDate);
  const timestamp = movement?.createdAt?.toDate?.() ||
    (movement?.createdAt?.seconds ? new Date(movement.createdAt.seconds * 1000) : movement?.createdAt ? new Date(movement.createdAt) : null);
  if (!date) return "—";
  const dateLabel = date.toLocaleDateString(locale, { timeZone: "UTC" });
  const timeLabel = timestamp && !Number.isNaN(timestamp.getTime())
    ? timestamp.toLocaleTimeString(locale, { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" })
    : "";
  return timeLabel ? `${dateLabel} · ${timeLabel}` : dateLabel;
}

function hasRecordedNumber(value) {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
}

export default function PurchaseMovementTimeline({ productsMap }) {
  const { t, lang } = useTranslate();
  const { movements, loading, loadingMore, error, hasMore, loadMore } = usePurchaseMovements();
  const [search, setSearch] = useState("");

  const filteredMovements = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return movements;
    return movements.filter((movement) => {
      const productName = productsMap[movement.productId]?.name || "";
      return [
        productName,
        movement.productId,
        movement.referenceId,
        movement.purchaseId,
        movement.branchName,
        movement.branchId,
        movement.userName,
        movement.userId,
      ].some((value) => String(value || "").toLowerCase().includes(term));
    });
  }, [movements, productsMap, search]);

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t("common.search")}
        aria-label={t("common.search")}
        style={{ padding: "11px 14px", border: "1px solid var(--aps-bg)", borderRadius: 10 }}
      />

      {loading && <div role="status">{t("common.loading")}</div>}
      {error && <div role="alert">{t("purchaseMovement.timelineError")}</div>}
      {!loading && !error && filteredMovements.length === 0 && (
        <div>{t("purchaseMovement.noMovements")}</div>
      )}

      {filteredMovements.map((movement) => {
        const isUndo = movement.type !== "purchase";
        const quantity = Number(movement.quantity);
        const before = hasRecordedNumber(movement.before)
          ? movement.before
          : t("purchaseMovement.unavailable");
        const after = hasRecordedNumber(movement.after)
          ? movement.after
          : t("purchaseMovement.unavailable");

        return (
          <article
            key={movement.id}
            style={{ border: "1px solid var(--aps-bg)", borderRadius: 12, padding: 14, display: "grid", gap: 8 }}
          >
            <strong>{productsMap[movement.productId]?.name || movement.productName || movement.productId || t("purchaseMovement.unavailable")}</strong>
            <div>{t("purchaseMovement.movementType")}: {t(isUndo ? "purchaseMovement.undoMovement" : "purchaseMovement.purchaseMovement")}</div>
            <div>{t("common.date")}: {formatDate(movement, lang === "ar" ? "ar-EG" : "en-US")}</div>
            <div>{t("common.quantity")}: {hasRecordedNumber(movement.quantity) ? `${isUndo ? "−" : "+"}${Math.abs(quantity)}` : t("purchaseMovement.unavailable")}</div>
            <div>{t("common.branch")}: {movement.branchName || movement.branchId || t("purchaseMovement.unavailable")}</div>
            <div>{t("purchaseMovement.reference")}: {movement.referenceId || movement.purchaseId || t("purchaseMovement.unavailable")}</div>
            <div>{t("purchaseMovement.beforeQuantity")}: {before} · {t("purchaseMovement.afterQuantity")}: {after}</div>
            <div>{t("common.user")}: {movement.userName || movement.userId || t("purchaseMovement.unavailable")}</div>
          </article>
        );
      })}

      {hasMore && (
        <AsyncActionButton type="button" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? t("common.loading") : t("purchaseMovement.loadMore")}
        </AsyncActionButton>
      )}
    </section>
  );
}
