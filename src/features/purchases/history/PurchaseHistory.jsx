import { useState } from "react";

import PageHeader from "../../../components/ui/layout/PageHeader";
import { useTranslate } from "../../../useTranslate";
import usePurchaseHistory from "./hooks/usePurchaseHistory";
import HistoryFilters from "./components/HistoryFilters";
import HistoryTable from "./components/HistoryTable";
import PurchaseMovementTimeline from "./components/PurchaseMovementTimeline";

export default function PurchaseHistory() {
  const { t, lang } = useTranslate();
  const [activeView, setActiveView] = useState("history");
  const {
    loading,
    error,
    purchases,
    productsMap,
    search,
    setSearch,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    openId,
    setOpenId,
  } = usePurchaseHistory();

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"}>
      <PageHeader
        title={t("stockEntry.history")}
        subtitle={t("stockEntry.subtitle")}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={() => setActiveView("history")} aria-pressed={activeView === "history"}>
            {t("stockEntry.history")}
          </button>
          <button type="button" onClick={() => setActiveView("timeline")} aria-pressed={activeView === "timeline"}>
            {t("purchaseMovement.timeline")}
          </button>
        </div>

        {activeView === "history" && (
          <>
            <HistoryFilters
              search={search}
              setSearch={setSearch}
              fromDate={fromDate}
              setFromDate={setFromDate}
              toDate={toDate}
              setToDate={setToDate}
            />

            {error && <div role="alert">{t("purchaseMovement.historyError")}</div>}
            {!error && (
              <HistoryTable
                purchases={purchases}
                productsMap={productsMap}
                openId={openId}
                setOpenId={setOpenId}
              />
            )}

            {loading && <div role="status">{t("common.loading")}</div>}
            {!loading && !error && purchases.length === 0 && (
              <div>{t("purchaseHistory.noHistory")}</div>
            )}
          </>
        )}

        {activeView === "timeline" && (
          <PurchaseMovementTimeline productsMap={productsMap} />
        )}
      </div>
    </div>
  );
}
