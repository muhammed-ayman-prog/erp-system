import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeDollarSign,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Download,
  FileText,
  Gift,
  Landmark,
  Receipt,
  RotateCcw,
  Search,
  Store,
  Target,
  TrendingUp,
  User2,
  X,
  Wallet,
} from "lucide-react";
import { createPortal } from "react-dom";
import { collection } from "firebase/firestore";
import { useSearchParams } from "react-router-dom";

import AsyncActionButton from "../components/ui/AsyncActionButton";
import { db } from "../firebaseDb";
import { subscribeBranchScopedCollection } from "../constants/branches";
import { useAuth } from "../store/useAuth";
import { useApp } from "../store/useApp";
import { useTranslate } from "../useTranslate";
import { theme } from "../theme";
import useIsMobile from "../hooks/useIsMobile";
import { getEffectiveBranchId } from "../utils/branchAccess";
import { formatInteger } from "../utils/numberFormat";
import { currencyLabel } from "../utils/localeLabels";
import { businessDateKeyToUtcDate, normalizeBusinessDateKey } from "../utils/businessDay";
import { groupDailyClosingRevisions } from "../utils/dailyClosingRevisions.mjs";
import { getDailyClosingReconciliation } from "../utils/dailyClosingReconciliation.mjs";
import { getDailyClosingHistoryStats, getClosingVarianceView } from "../utils/dailyClosingVariance.mjs";
import { exportClosingPDF } from "../utils/exportClosingPDF";
import { shouldActivateClosingHistoryRow } from "../utils/closingHistoryRowActivation.mjs";
import { deriveDailyClosingHistoryLoadState } from "../utils/dailyClosingHistoryLoadState.mjs";

const EMPTY_CLOSINGS = [];

function activateClosingRow(event, onOpen) {
  if (!shouldActivateClosingHistoryRow(event)) return;
  if (event.type === "keydown") event.preventDefault();
  onOpen();
}

const cardStyle = {
  background: theme.colors.card,
  border: `1px solid ${theme.colors.border}`,
  borderRadius: 20,
  boxShadow: "0 5px 18px color-mix(in srgb, var(--aps-brand-800) 4%, transparent)",
};

const formatMoney = (num, lang = "en") =>
  `${formatInteger(Number(num || 0), lang)} ${currencyLabel(lang)}`;

const timestampToMillis = (timestamp) => {
  if (typeof timestamp?.toMillis === "function") return timestamp.toMillis();
  if (typeof timestamp?.seconds === "number") return timestamp.seconds * 1000;
  if (timestamp instanceof Date) return timestamp.getTime();
  const parsed = timestamp ? new Date(timestamp).getTime() : 0;
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatDate = (timestamp, lang) => {
  const millis = timestampToMillis(timestamp);
  if (!millis) return "-";
  const date = new Date(millis);
  const datePart = date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Africa/Cairo",
  });
  const timePart = date.toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Cairo",
  });
  return `${datePart} • ${timePart}`;
};

const formatBusinessDate = (value, lang) => {
  const dateKey = normalizeBusinessDateKey(value);
  const date = businessDateKeyToUtcDate(dateKey);
  if (!date) return "-";
  return date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  });
};

const statusStyles = {
  matched: { bg: "var(--aps-surface)", color: "var(--aps-success)", border: "var(--aps-olive-soft)" },
  over: { bg: "var(--aps-danger-soft)", color: "var(--aps-danger)", border: "var(--aps-danger-soft)" },
  short: { bg: "var(--aps-surface)", color: "var(--aps-danger)", border: "var(--aps-danger-soft)" },
  mixed: { bg: "var(--aps-danger-soft)", color: "var(--aps-danger)", border: "var(--aps-danger-soft)" },
  reopened: { bg: "var(--aps-surface-soft)", color: "var(--aps-brand-600)", border: "var(--aps-brand-100)" },
};

const getStatusLabel = (status, t) => {
  const keys = {
    matched: "dailyClosing.statusMatched",
    over: "dailyClosing.statusOver",
    short: "dailyClosing.statusShort",
    mixed: "dailyClosing.statusMixed",
    reopened: "dailyClosing.reopened",
  };
  return t(keys[status] || keys.matched);
};

function StatusBadge({ status, t }) {
  const style = statusStyles[status] || statusStyles.matched;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        width: "fit-content",
        padding: "7px 11px",
        borderRadius: 999,
        background: style.bg,
        color: style.color,
        border: `1px solid ${style.border}`,
        fontWeight: 850,
        fontSize: 11,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor" }} />
      {getStatusLabel(status, t)}
    </span>
  );
}

export default function DailyClosingHistory() {
  const { user } = useAuth();
  const { selectedBranch } = useApp();
  const { lang, t } = useTranslate();
  const isMobile = useIsMobile();
  const [searchParams] = useSearchParams();
  const isOwner = String(user?.role || "").trim().toLowerCase() === "owner";
  const requestedBranchId = String(searchParams.get("branchId") || "").trim();
  const requestedBusinessDateValue = String(searchParams.get("businessDate") || "").trim();
  const notificationBranchId = isOwner &&
    /^[A-Za-z0-9_-]{1,150}$/.test(requestedBranchId) &&
    !["all", "__all_assigned__"].includes(requestedBranchId)
    ? requestedBranchId
    : "";
  const notificationBusinessDate = isOwner && requestedBusinessDateValue
    ? normalizeBusinessDateKey(requestedBusinessDateValue)
    : "";
  // Owner notifications may focus the history page on the affected branch,
  // even when the global branch selector is currently set to another branch.
  const branchToUse = notificationBranchId || getEffectiveBranchId(user, selectedBranch);

  const [closingsState, setClosingsState] = useState({ scope: "", rows: EMPTY_CLOSINGS });
  const [historyRequestState, setHistoryRequestState] = useState({
    branchId: "",
    requestKey: -1,
    status: "idle",
  });
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [selectedClosingId, setSelectedClosingId] = useState(null);
  const autoOpenedNotificationClosingId = useRef(null);
  const [sortBy, setSortBy] = useState("latest");

  const { loading, loadError } = deriveDailyClosingHistoryLoadState(
    branchToUse,
    reloadKey,
    historyRequestState
  );
  const closings = closingsState.scope === branchToUse ? closingsState.rows : EMPTY_CLOSINGS;
  const currentClosings = useMemo(() => groupDailyClosingRevisions(closings), [closings]);
  const notificationTargetClosing = useMemo(() => {
    if (!notificationBranchId || !notificationBusinessDate) return null;
    return currentClosings.find((item) =>
      !item.isReopenedOnly &&
      item.branchId === notificationBranchId &&
      normalizeBusinessDateKey(item.businessDate) === notificationBusinessDate
    ) || null;
  }, [currentClosings, notificationBranchId, notificationBusinessDate]);

  const notificationTargetClosingId = notificationTargetClosing?.id || null;

  useEffect(() => {
    if (
      loading ||
      !notificationTargetClosingId ||
      autoOpenedNotificationClosingId.current === notificationTargetClosingId
    ) {
      return undefined;
    }

    let active = true;
    // Defer the selection update until after the effect setup. This avoids a
    // synchronous state update during the effect and prevents reopening the
    // same notification modal after the Owner intentionally closes it.
    Promise.resolve().then(() => {
      if (!active) return;
      autoOpenedNotificationClosingId.current = notificationTargetClosingId;
      setSelectedClosingId(notificationTargetClosingId);
    });

    return () => {
      active = false;
    };
  }, [loading, notificationTargetClosingId]);

  useEffect(() => {
    if (!branchToUse) return undefined;

    let active = true;
    const requestKey = reloadKey;
    const commitWhileActive = (commit) => {
      // The branch-scoped subscription can synchronously return an empty result
      // when there are no authorized query chunks. Defer all state commits so
      // this effect never updates React state during its own setup phase.
      Promise.resolve().then(() => {
        if (active) commit();
      });
    };

    const unsubscribe = subscribeBranchScopedCollection({
      collectionRef: collection(db, "dailyClosings"),
      user,
      selectedBranch: branchToUse,
      orderByField: "createdAt",
      direction: "desc",
      onData: (rows) => {
        commitWhileActive(() => {
          setClosingsState({ scope: branchToUse, rows });
          setSelectedClosingId(null);
          setHistoryRequestState({
            branchId: branchToUse,
            requestKey,
            status: "loaded",
          });
        });
      },
      onError: (error) => {
        commitWhileActive(() => {
          console.error("Daily Closing History Error:", error);
          setSelectedClosingId(null);
          setHistoryRequestState({
            branchId: branchToUse,
            requestKey,
            status: "error",
          });
        });
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [branchToUse, user, reloadKey]);

  const filteredData = useMemo(() => {
    let data = [...currentClosings];
    const searchTerm = search.trim().toLowerCase();

    if (searchTerm) {
      data = data.filter((item) => {
        const revisionSearch = (item.revisionHistory || [])
          .map((revision) => `${revision.createdBy || ""} ${revision.reopenedByName || ""} ${getDailyClosingReconciliation(revision).status}`)
          .join(" ");
        const searchableText = `${item.branchName || ""} ${item.createdBy || ""} ${normalizeBusinessDateKey(item.businessDate) || ""} ${item.notes || ""} ${getDailyClosingReconciliation(item).status} ${revisionSearch}`.toLowerCase();
        return searchableText.includes(searchTerm);
      });
    }

    if (sortBy === "highestDiff") {
      data.sort((a, b) =>
        getDailyClosingReconciliation(b).grossDifference - getDailyClosingReconciliation(a).grossDifference
      );
    } else if (sortBy === "cash") {
      data.sort((a, b) => Number(b.actualCash || 0) - Number(a.actualCash || 0));
    } else if (sortBy === "latest") {
      data.sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
    }

    return data;
  }, [currentClosings, search, sortBy]);

  const stats = useMemo(() => getDailyClosingHistoryStats(filteredData), [filteredData]);

  const selectedItem = useMemo(
    () => filteredData.find((item) => item.id === selectedClosingId) || null,
    [filteredData, selectedClosingId]
  );
 const closeDetails = useCallback(
  () => setSelectedClosingId(null),
  [setSelectedClosingId]
);

  if (loading) {
    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))",
          gap: 14,
        }}
      >
        {Array.from({ length: isMobile ? 2 : 4 }).map((_, index) => (
          <div key={index} style={{ height: 124, borderRadius: 18, background: "var(--aps-surface-soft)", animation: "closingHistoryPulse 1.3s ease-in-out infinite" }} />
        ))}
        <style>{"@keyframes closingHistoryPulse { 0%,100% {opacity:.55} 50% {opacity:1} }"}</style>
      </div>
    );
  }

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} style={{ width: "100%", minWidth: 0, paddingBottom: 32 }}>
      <style>{`
        .closing-history-row { cursor: pointer; transition: background .15s ease; }
        .closing-history-row:hover { background: var(--aps-surface) !important; }
        .closing-history-row:focus-visible { outline: 3px solid color-mix(in srgb, var(--aps-brand-600) 38%, transparent); outline-offset: -3px; }
        .closing-history-control:focus-visible { outline: 3px solid color-mix(in srgb, var(--aps-brand-600) 35%, transparent); outline-offset: 2px; }
        .closing-history-pdf:hover { transform: translateY(-1px); background: var(--aps-surface-soft) !important; }
        .closing-history-mobile-card { min-width: 0; overflow: hidden; cursor: pointer; transition: border-color .15s ease, background .15s ease, transform .15s ease; }
        .closing-history-mobile-card:hover { border-color: var(--aps-brand-100); background: var(--aps-surface) !important; }
        .closing-history-mobile-card:active { transform: scale(.995); }
        .closing-history-mobile-card:focus-visible { outline: 3px solid color-mix(in srgb, var(--aps-brand-600) 38%, transparent); outline-offset: 2px; }
      `}</style>

      <div style={{ ...cardStyle, padding: isMobile ? 16 : 24, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 14, marginBottom: 20, background: "linear-gradient(135deg, var(--aps-surface) 0%, var(--aps-surface) 72%)", borderColor: "var(--aps-surface-soft)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 13, minWidth: 0 }}>
          <div style={{ width: isMobile ? 44 : 52, height: isMobile ? 44 : 52, flexShrink: 0, borderRadius: 15, display: "grid", placeItems: "center", background: "var(--aps-surface-soft)", color: "var(--aps-brand-600)" }}>
            <FileText size={isMobile ? 22 : 26} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, color: "var(--aps-brand-800)", fontSize: isMobile ? 20 : 26, lineHeight: 1.3, fontWeight: 900 }}>{t("dailyClosing.historyTitle")}</h1>
            <div style={{ marginTop: 5, color: "var(--aps-brand-600)", fontSize: isMobile ? 12 : 13, lineHeight: 1.6 }}>{t("dailyClosing.reviewClosings")}</div>
          </div>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "9px 12px", borderRadius: 12, background: "var(--aps-surface)", border: "1px solid var(--aps-surface-soft)", color: "var(--aps-brand-600)", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}>
          <CalendarDays size={16} />
          {formatInteger(stats.total, lang)} {t("dailyClosing.closings")}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, minmax(0, 1fr))" : "repeat(5, minmax(0, 1fr))", gap: 11, marginBottom: 20 }}>
        <StatCard title={t("dailyClosing.closings")} value={stats.total} icon={<CalendarDays size={18} />} color="var(--aps-brand-600)" />
        <StatCard title={t("dailyClosing.matchedCount")} value={stats.matched} icon={<CheckCircle2 size={18} />} color="var(--aps-success)" />
        <StatCard title={t("dailyClosing.cashOver")} value={stats.over} icon={<TrendingUp size={18} />} color="var(--aps-danger)" />
        <StatCard title={t("dailyClosing.shortages")} value={stats.shortage} icon={<AlertTriangle size={18} />} color="var(--aps-danger)" />
        <StatCard title={t("dailyClosing.mixedCount")} value={stats.mixed} icon={<ArrowLeftRight size={18} />} color="var(--aps-danger)" />
      </div>

      <div style={{ ...cardStyle, padding: isMobile ? 14 : 19, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: isMobile ? "stretch" : "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 13 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 850, color: theme.colors.text }}>{t("dailyClosing.searchFilters")}</div>
            <div style={{ marginTop: 4, fontSize: 11, color: theme.colors.textSecondary }}>{t("dailyClosing.searchFiltersHint")}</div>
          </div>
          <div style={{ padding: "7px 10px", borderRadius: 10, background: "var(--aps-surface)", border: `1px solid ${theme.colors.border}`, color: theme.colors.textSecondary, fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>
            {formatInteger(filteredData.length, lang)} {t("dailyClosing.results")}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(240px, 1fr) minmax(190px, 230px) auto", gap: 10, alignItems: "center" }}>
          <div style={{ position: "relative", minWidth: 0 }}>
            <Search size={17} style={{ position: "absolute", top: "50%", transform: "translateY(-50%)", right: lang === "ar" ? 14 : "auto", left: lang === "en" ? 14 : "auto", color: "var(--aps-brand-600)", pointerEvents: "none" }} />
            <input className="closing-history-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("dailyClosing.search")} style={{ width: "100%", height: 46, boxSizing: "border-box", borderRadius: 12, border: `1px solid ${theme.colors.border}`, padding: lang === "ar" ? "0 42px 0 12px" : "0 12px 0 42px", background: "var(--aps-surface)", color: theme.colors.text, fontSize: 13, outline: "none" }} />
          </div>
          <select className="closing-history-control" value={sortBy} onChange={(event) => setSortBy(event.target.value)} style={{ width: "100%", height: 46, borderRadius: 12, border: `1px solid ${theme.colors.border}`, padding: "0 12px", background: "var(--aps-surface)", color: theme.colors.text, fontSize: 12, fontWeight: 700, outline: "none" }}>
            <option value="latest">{t("dailyClosing.latest")}</option>
            <option value="highestDiff">{t("dailyClosing.highestDiff")}</option>
            <option value="cash">{t("dailyClosing.highestCash")}</option>
          </select>
          <button type="button" className="closing-history-control" onClick={() => setSearch("")} disabled={!search} style={{ height: 46, padding: "0 15px", borderRadius: 12, border: `1px solid ${theme.colors.border}`, background: "var(--aps-surface)", color: search ? "var(--aps-brand-600)" : theme.colors.textSecondary, fontSize: 12, fontWeight: 800, cursor: search ? "pointer" : "not-allowed", whiteSpace: "nowrap" }}>
            {t("dailyClosing.clearSearch")}
          </button>
        </div>
      </div>

      {loadError && (
        <div style={{ ...cardStyle, padding: 22, textAlign: "center", marginBottom: 18 }}>
          <AlertTriangle size={28} color="var(--aps-danger)" />
          <div style={{ marginTop: 8, fontWeight: 850, color: theme.colors.text }}>{t("dailyClosing.historyLoadError")}</div>
          <button type="button" className="closing-history-control" onClick={() => {
            setSelectedClosingId(null);
            setReloadKey((value) => value + 1);
          }} style={{ marginTop: 13, minHeight: 42, borderRadius: 11, border: `1px solid ${theme.colors.border}`, padding: "0 16px", background: "var(--aps-surface)", color: "var(--aps-brand-700)", fontWeight: 800 }}>{t("common.retry")}</button>
        </div>
      )}

      {!loadError && filteredData.length === 0 && (
        <div style={{ ...cardStyle, padding: isMobile ? 30 : 50, textAlign: "center" }}>
          <div style={{ width: 62, height: 62, margin: "0 auto 15px", borderRadius: 20, display: "grid", placeItems: "center", background: "var(--aps-surface)", color: "var(--aps-brand-600)" }}><FileText size={29} /></div>
          <div style={{ fontSize: 18, fontWeight: 900, color: theme.colors.text, marginBottom: 7 }}>{t("common.noData")}</div>
          <div style={{ color: theme.colors.textSecondary, fontSize: 12, lineHeight: 1.7 }}>{t("dailyClosing.noData")}</div>
        </div>
      )}

      {!loadError && filteredData.length > 0 && (
        <div style={{ ...cardStyle, overflow: "hidden" }}>
          <div style={{ padding: isMobile ? "14px" : "17px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, borderBottom: `1px solid ${theme.colors.border}`, background: "var(--aps-surface)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <CalendarDays size={18} color="var(--aps-brand-600)" />
              <strong style={{ fontSize: 13, color: theme.colors.text }}>{t("dailyClosing.historyTitle")}</strong>
            </div>
            <span style={{ padding: "6px 10px", borderRadius: 9, background: "var(--aps-surface-soft)", color: "var(--aps-brand-600)", fontSize: 11, fontWeight: 800 }}>{formatInteger(filteredData.length, lang)} {t("dailyClosing.records")}</span>
          </div>

          {isMobile ? (
            <div style={{ display: "grid", gap: 10, padding: 12 }}>
              {filteredData.map((item) => (
                <MobileClosingCard
                  key={item.id}
                  item={item}
                  onOpen={() => setSelectedClosingId(item.id)}
                  lang={lang}
                  t={t}
                />
              ))}
            </div>
          ) : (
            <div style={{ overflowX: "auto", width: "100%" }}>
              <table style={{ width: "100%", minWidth: 760, borderCollapse: "separate", borderSpacing: 0 }}>
                <thead>
                  <tr>
                    <Th>{t("dailyClosing.branch")}</Th>
                    <Th>{t("common.date")}</Th>
                    <Th>{t("dailyClosing.shortageOrSurplus")}</Th>
                    <Th>{t("dailyClosing.user")}</Th>
                    <Th>{t("dailyClosing.createdAt")}</Th>
                    <Th>{t("common.pdf")}</Th>
                  </tr>
                </thead>
                <tbody>
                  {filteredData.map((item) => {
                    const selected = selectedClosingId === item.id;
                    const reconciliation = getDailyClosingReconciliation(item);
                    return (
                      <tr
                        key={item.id}
                        className="closing-history-row"
                        tabIndex={0}
                        aria-haspopup="dialog"
                        aria-expanded={selected}
                        aria-label={`${t("dailyClosing.showDetails")}: ${item.branchName || "-"} · ${formatBusinessDate(item.businessDate, lang)}`}
                        onClick={(event) => activateClosingRow(event, () => setSelectedClosingId(item.id))}
                        onKeyDown={(event) => activateClosingRow(event, () => setSelectedClosingId(item.id))}
                        style={{ background: selected ? "var(--aps-surface)" : "transparent" }}
                      >
                        <Td><CellWithIcon icon={<Store size={14} />} text={item.branchName || "-"} /></Td>
                        <Td><span style={{ fontWeight: 750 }}>{formatBusinessDate(item.businessDate, lang)}</span></Td>
                        <Td>
                          <div style={{ display: "grid", justifyItems: "start", gap: 4 }}>
                            <ClosingVarianceValue item={item} summary={reconciliation} lang={lang} t={t} />
                            {!item.isReopenedOnly && item.revisionCount > 0 && <span style={{ fontSize: 10, color: "var(--aps-brand-600)", fontWeight: 750 }}>{t("dailyClosing.hasRevisions")}</span>}
                          </div>
                        </Td>
                        <Td><CellWithIcon icon={<User2 size={13} />} text={item.createdBy || "-"} /></Td>
                        <Td><CellWithIcon icon={<Clock3 size={13} />} text={formatDate(item.createdAt, lang)} /></Td>
                        <Td>
                          {!item.isReopenedOnly ? (
                            <PdfButton item={item} lang={lang} t={t} />
                          ) : <span style={{ color: theme.colors.textSecondary }}>—</span>}
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {selectedItem && (
        <ClosingDetailsModal isMobile={isMobile} lang={lang} onClose={closeDetails} t={t}>
          <ClosingDetailPanel item={selectedItem} isMobile={isMobile} lang={lang} t={t} onClose={closeDetails} />
        </ClosingDetailsModal>
      )}
    </div>
  );
}

function ClosingDetailsModal({ children, isMobile, lang, onClose, t }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus({ preventScroll: true });

    const getFocusableElements = () => Array.from(
      dialogRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) || []
    ).filter((element) => element.getAttribute("aria-hidden") !== "true");

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = getFocusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      if (previousFocus && typeof previousFocus.focus === "function") {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [onClose]);

  return createPortal(
    <div
      dir={lang === "ar" ? "rtl" : "ltr"}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        alignItems: isMobile ? "stretch" : "center",
        justifyContent: "center",
        padding: isMobile ? 0 : 20,
        boxSizing: "border-box",
        background: "rgba(15, 23, 42, .48)",
        backdropFilter: "blur(5px)",
        WebkitBackdropFilter: "blur(5px)",
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("dailyClosing.closingDetails")}
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
        style={{
          width: isMobile ? "100vw" : "min(1120px, calc(100vw - 40px))",
          maxWidth: isMobile ? "100vw" : 1120,
          height: isMobile ? "100dvh" : "auto",
          maxHeight: isMobile ? "100dvh" : "min(92dvh, 920px)",
          overflowY: "auto",
          overscrollBehavior: "contain",
          WebkitOverflowScrolling: "touch",
          background: theme.colors.card,
          border: isMobile ? "none" : `1px solid ${theme.colors.border}`,
          borderRadius: isMobile ? 0 : 22,
          boxShadow: theme.shadow.xl,
          outline: "none",
        }}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

function ClosingVarianceValue({ item, summary, lang, t }) {
  const view = getClosingVarianceView(item, summary);
  if (view.status === "over" || view.status === "short") {
    const sign = view.amount > 0 ? "+" : "-";
    const amount = `${sign}${formatInteger(Math.abs(view.amount), lang)} ${currencyLabel(lang)}`;
    return (
      <span dir="ltr" title={`${t("dailyClosing.shortageOrSurplus")}: ${amount}`} style={{ color: "var(--aps-danger)", fontSize: 12, fontWeight: 900, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
        {amount}
      </span>
    );
  }

  return <StatusBadge status={view.status} t={t} />;
}

function MobileClosingCard({ item, onOpen, lang, t }) {
  const summary = getDailyClosingReconciliation(item);

  return (
    <article
      className="closing-history-mobile-card"
      tabIndex={0}
      aria-haspopup="dialog"
      aria-label={`${t("dailyClosing.showDetails")}: ${item.branchName || "-"} · ${formatBusinessDate(item.businessDate, lang)}`}
      onClick={(event) => activateClosingRow(event, onOpen)}
      onKeyDown={(event) => activateClosingRow(event, onOpen)}
      style={{ ...cardStyle, padding: 13, borderRadius: 15, boxShadow: "none" }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 9 }}>
        <div style={{ minWidth: 0, display: "grid", gap: 5 }}>
          <strong style={{ color: theme.colors.text, fontSize: 13, overflowWrap: "anywhere" }}>{item.branchName || "-"}</strong>
          <span style={{ color: theme.colors.textSecondary, fontSize: 11 }}>{formatBusinessDate(item.businessDate, lang)}</span>
          <span style={{ color: theme.colors.textSecondary, fontSize: 10 }}>{formatDate(item.createdAt, lang)}</span>
        </div>
        <ClosingVarianceValue item={item} summary={summary} lang={lang} t={t} />
      </div>
      {!item.isReopenedOnly && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 9, marginTop: 12, padding: 10, borderRadius: 11, background: "var(--aps-surface)" }}>
          <div>
            <span style={{ display: "block", color: theme.colors.textSecondary, fontSize: 10, marginBottom: 4 }}>{t("dailyClosing.actualTotal")}</span>
            <strong dir="ltr" style={{ color: theme.colors.text, fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{formatMoney(summary.actualTotal, lang)}</strong>
          </div>
        </div>
      )}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 11, paddingTop: 9, borderTop: `1px solid ${theme.colors.border}` }}>
        <span style={{ minWidth: 0, color: "var(--aps-brand-600)", fontSize: 11, fontWeight: 800 }}>{t("dailyClosing.showDetails")}</span>
        {!item.isReopenedOnly && <PdfButton item={item} lang={lang} t={t} compact />}
      </div>
      <div style={{ marginTop: 9, display: "flex", alignItems: "center", gap: 6, color: theme.colors.textSecondary, fontSize: 10 }}>
        <User2 size={12} />
        <span>{item.createdBy || "-"}</span>
        {!item.isReopenedOnly && item.revisionCount > 0 && <span style={{ color: "var(--aps-brand-600)", fontWeight: 750 }}>· {t("dailyClosing.hasRevisions")}</span>}
      </div>
    </article>
  );
}

function ClosingDetailPanel({ item, isMobile, lang, t, onClose }) {
  const summary = getDailyClosingReconciliation(item);
  const revisions = item.isReopenedOnly ? (item.revisionHistory || []) : (item.revisions || []);
  const showVisa = summary.tenders.some((tender) => tender.key === "visa");
  const showInstapay = summary.tenders.some((tender) => tender.key === "instapay");

  return (
    <section aria-label={t("dailyClosing.closingDetails")} style={{ margin: 0, padding: isMobile ? 16 : 24, minWidth: 0, width: "100%", boxSizing: "border-box", background: "transparent", border: "none", borderRadius: 0, boxShadow: "none", animation: "closingHistoryFadeIn .18s ease" }}>
      <style>{"@keyframes closingHistoryFadeIn { from {opacity:0; transform:translateY(5px)} to {opacity:1; transform:translateY(0)} }"}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
          <div style={{ width: 42, height: 42, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: 13, background: "var(--aps-surface-soft)", color: "var(--aps-brand-600)" }}><BadgeDollarSign size={21} /></div>
          <div style={{ minWidth: 0 }}>
            <div style={{ color: theme.colors.textSecondary, fontSize: 11, marginBottom: 3 }}>{t("dailyClosing.closingDetails")}</div>
            <strong style={{ display: "block", color: theme.colors.text, fontSize: 14, overflowWrap: "anywhere" }}>{item.branchName || "-"}</strong>
            <span style={{ color: theme.colors.textSecondary, fontSize: 11 }}>{formatBusinessDate(item.businessDate, lang)}</span>
          </div>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 9, flexShrink: 0 }}>
          <StatusBadge status={item.isReopenedOnly ? "reopened" : summary.status} t={t} />
          <button
            type="button"
            className="closing-history-control"
            onClick={onClose}
            aria-label={t("dailyClosing.closeDetails")}
            title={t("dailyClosing.closeDetails")}
            style={{ width: 38, height: 38, display: "grid", placeItems: "center", borderRadius: 11, border: `1px solid ${theme.colors.border}`, background: "var(--aps-surface)", color: theme.colors.textSecondary, cursor: "pointer", flexShrink: 0 }}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {item.isReopenedOnly ? (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 14, marginBottom: 18, borderRadius: 13, background: "var(--aps-surface-soft)", border: "1px solid var(--aps-brand-100)", color: "var(--aps-brand-700)", fontSize: 12, lineHeight: 1.7, fontWeight: 700 }}>
          <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{t("dailyClosing.noActiveClosing")}</span>
        </div>
      ) : (
        <>
          <div style={{ ...cardStyle, padding: isMobile ? 13 : 16, marginBottom: 19, boxShadow: "none", background: "var(--aps-surface)" }}>
            <div style={{ color: theme.colors.textSecondary, fontSize: 11, marginBottom: 5 }}>{t("dailyClosing.actualTotal")}</div>
            <div dir="ltr" style={{ color: "var(--aps-brand-800)", fontSize: isMobile ? 22 : 26, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{formatMoney(summary.actualTotal, lang)}</div>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3, minmax(0, 1fr))", gap: 9, marginTop: 12 }}>
              {summary.tenders.map((tender) => (
                <div key={tender.key} style={{ minWidth: 0, padding: 10, borderRadius: 10, background: theme.colors.card, border: `1px solid ${theme.colors.border}` }}>
                  <span style={{ display: "block", color: theme.colors.textSecondary, fontSize: 10, marginBottom: 4 }}>{t(`dailyClosing.${tender.key}`)}</span>
                  <strong dir="ltr" style={{ color: theme.colors.text, fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{formatMoney(tender.actual, lang)}</strong>
                </div>
              ))}
            </div>
          </div>

          <DetailSection title={t("dailyClosing.paymentReconciliation")} subtitle={t("dailyClosing.paymentReconciliationHint")}>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, minWidth: 0 }}>
              <PaymentReconciliationCard tender={summary.tenders.find((tender) => tender.key === "cash")} title={t("dailyClosing.cash")} icon={<Wallet size={18} />} lang={lang} t={t} />
              {showVisa && <PaymentReconciliationCard tender={summary.tenders.find((tender) => tender.key === "visa")} title={t("dailyClosing.visa")} icon={<CreditCard size={18} />} lang={lang} t={t} />}
              {showInstapay && <PaymentReconciliationCard tender={summary.tenders.find((tender) => tender.key === "instapay")} title={t("dailyClosing.instapay")} icon={<Landmark size={18} />} lang={lang} t={t} />}
            </div>
          </DetailSection>

          <DetailSection title={t("dailyClosing.dailyActivitySummary")} subtitle={t("dailyClosing.dailyActivitySummaryHint")}>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, minmax(0, 1fr))" : "repeat(auto-fit, minmax(155px, 1fr))", gap: 10, minWidth: 0 }}>
              <BreakdownCard title={t("dailyClosing.salesTotal")} value={item.totalSales} color="var(--aps-brand-600)" icon={<BadgeDollarSign size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.cashSales")} value={item.cashSales} color="var(--aps-success)" icon={<Wallet size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.visa")} value={item.visaSales} color="var(--aps-brand-600)" icon={<CreditCard size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.instapay")} value={item.instapaySales} color="var(--aps-brand-800)" icon={<Landmark size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.refundsOnly")} value={item.refunds} color="var(--aps-danger)" icon={<RotateCcw size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.exchangeDifference")} value={item.exchangeDifference || 0} color={Number(item.exchangeDifference || 0) < 0 ? "var(--aps-danger)" : "var(--aps-success)"} icon={<ArrowLeftRight size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.expensesOnly")} value={item.expenses} color="var(--aps-brand-500)" icon={<Receipt size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.loansOnly")} value={item.loans} color="var(--aps-brand-700)" icon={<Landmark size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.bonusesOnly")} value={item.bonuses} color="var(--aps-success)" icon={<Gift size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.branchDailyTargets")} value={item.branchDailyTargets || 0} color="var(--aps-brand-600)" icon={<Target size={17} />} lang={lang} />
              <BreakdownCard title={t("dailyClosing.invoiceCount")} value={item.invoices} color="var(--aps-brand-600)" icon={<FileText size={17} />} lang={lang} isMoney={false} />
              <BreakdownCard title={t("dailyClosing.exchangeCount")} value={item.exchangeCount || 0} color="var(--aps-brand-600)" icon={<ArrowLeftRight size={17} />} lang={lang} isMoney={false} />
            </div>
          </DetailSection>

          {item.notes && <div style={{ borderRadius: 14, padding: 14, background: "var(--aps-surface)", border: `1px solid ${theme.colors.border}`, display: "flex", alignItems: "flex-start", gap: 10 }}>
            <FileText size={17} color="var(--aps-brand-600)" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: "block", fontSize: 12, color: theme.colors.text, marginBottom: 5 }}>{t("dailyClosing.notesTitle")}</strong>
              <div style={{ fontSize: 12, lineHeight: 1.8, color: theme.colors.textSecondary, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.notes}</div>
            </div>
          </div>}
        </>
      )}

      {revisions.length > 0 && (
        <div style={{ marginTop: item.isReopenedOnly ? 0 : 19 }}>
          <DetailSection title={t("dailyClosing.revisionHistory")} subtitle={t("dailyClosing.revisionHistoryHint")}>
            <div style={{ display: "grid", gap: 9 }}>
              {[...revisions].sort((a, b) => timestampToMillis(a.createdAt) - timestampToMillis(b.createdAt)).map((revision) => (
                <RevisionAttemptCard key={revision.id} revision={revision} lang={lang} t={t} />
              ))}
            </div>
          </DetailSection>
        </div>
      )}
    </section>
  );
}

function RevisionAttemptCard({ revision, lang, t }) {
  const summary = getDailyClosingReconciliation(revision);
  return (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12, padding: 13, borderRadius: 12, background: "var(--aps-surface)", border: `1px solid ${theme.colors.border}` }}>
      <div style={{ minWidth: 0, display: "grid", gap: 5 }}>
        <strong style={{ color: theme.colors.text, fontSize: 12 }}>{revision.status === "reopened" ? t("dailyClosing.reopenedAttempt") : t("dailyClosing.previousAttempt")}</strong>
        <span style={{ color: theme.colors.textSecondary, fontSize: 11 }}>{revision.createdBy || "—"} · {formatDate(revision.createdAt, lang)}</span>
        {revision.reopenedByName && <span style={{ color: theme.colors.textSecondary, fontSize: 11 }}>{t("dailyClosing.reopenedBy")}: {revision.reopenedByName}{revision.reopenedAt ? ` · ${formatDate(revision.reopenedAt, lang)}` : ""}</span>}
        <span style={{ color: theme.colors.textSecondary, fontSize: 11 }}>{t("dailyClosing.actualTotal")}: <strong dir="ltr" style={{ color: theme.colors.text }}>{formatMoney(summary.actualTotal, lang)}</strong></span>
      </div>
      <div style={{ display: "grid", justifyItems: "end", gap: 6 }}>
        <StatusBadge status={summary.status} t={t} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" }}>
          {summary.tenders.map((tender) => (
            <span key={tender.key} style={{ fontSize: 10, color: tender.difference < 0 ? "var(--aps-danger)" : tender.difference > 0 ? "var(--aps-brand-700)" : theme.colors.textSecondary }}>
              {t(`dailyClosing.${tender.key}`)}: {tender.difference > 0 ? "+" : ""}{formatMoney(tender.difference, lang)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function PdfButton({ item, lang, t, compact = false }) {
  return (
    <AsyncActionButton
      type="button"
      className="closing-history-pdf closing-history-control"
      title={t("dailyClosing.downloadPdf")}
      aria-label={t("dailyClosing.downloadPdf")}
      onClick={(event) => {
        event.stopPropagation();
        return exportClosingPDF(item, lang);
      }}
      style={{ width: compact ? 42 : 36, height: 38, flexShrink: 0, borderRadius: 10, border: "1px solid var(--aps-brand-100)", background: "var(--aps-surface)", color: "var(--aps-brand-600)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "all .18s ease" }}
    >
      <Download size={16} />
    </AsyncActionButton>
  );
}

function DetailSection({ title, subtitle, children }) {
  return (
    <div style={{ marginBottom: 18, minWidth: 0 }}>
      <div style={{ marginBottom: 11 }}>
        <div style={{ fontSize: 13, fontWeight: 900, color: theme.colors.text }}>{title}</div>
        <div style={{ marginTop: 3, fontSize: 10, lineHeight: 1.6, color: theme.colors.textSecondary }}>{subtitle}</div>
      </div>
      {children}
    </div>
  );
}

function PaymentReconciliationCard({ tender, title, icon, lang, t }) {
  if (!tender) return null;
  const status = tender.difference === 0 ? "matched" : tender.difference > 0 ? "over" : "short";
  return (
    <div style={{ ...cardStyle, minWidth: 0, padding: 15, borderRadius: 15, boxShadow: "0 2px 8px color-mix(in srgb, var(--aps-brand-800) 2.5%, transparent)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 9, marginBottom: 13 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <div style={{ width: 33, height: 33, flexShrink: 0, borderRadius: 10, display: "grid", placeItems: "center", background: "var(--aps-surface-soft)", color: "var(--aps-brand-600)" }}>{icon}</div>
          <strong style={{ color: theme.colors.text, fontSize: 12 }}>{title}</strong>
        </div>
        <StatusBadge status={status} t={t} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 9 }}>
        <ReconciliationValue label={t("dailyClosing.expected")} value={tender.expected} lang={lang} />
        <ReconciliationValue label={t("dailyClosing.actual")} value={tender.actual} lang={lang} />
      </div>
      <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px dashed ${theme.colors.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: 10, color: theme.colors.textSecondary, fontWeight: 750 }}>{t("dailyClosing.difference")}</span>
        <strong dir="ltr" style={{ color: statusStyles[status].color, fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{tender.difference > 0 ? "+" : ""}{formatMoney(tender.difference, lang)}</strong>
      </div>
    </div>
  );
}

function ReconciliationValue({ label, value, lang }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 10, color: theme.colors.textSecondary, marginBottom: 5, fontWeight: 700 }}>{label}</div>
      <div dir="ltr" style={{ color: theme.colors.text, fontSize: 13, fontWeight: 850, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>{formatMoney(value, lang)}</div>
    </div>
  );
}

function BreakdownCard({ title, value, color, icon, lang, isMoney = true }) {
  return (
    <div style={{ ...cardStyle, minWidth: 0, minHeight: isMoney ? 103 : 94, padding: 13, borderRadius: 14, boxShadow: "0 2px 8px color-mix(in srgb, var(--aps-brand-800) 2.5%, transparent)", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 11 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 7 }}>
        <div style={{ fontSize: 10, lineHeight: 1.5, fontWeight: 750, color: theme.colors.textSecondary, minWidth: 0 }}>{title}</div>
        <div style={{ width: 31, height: 31, flexShrink: 0, borderRadius: 9, display: "grid", placeItems: "center", background: "var(--aps-surface-soft)", color }}>{icon}</div>
      </div>
      <div dir={isMoney ? "ltr" : undefined} style={{ color, fontSize: isMoney ? "clamp(14px, 2vw, 18px)" : 21, fontWeight: 900, lineHeight: 1.3, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
        {isMoney ? formatMoney(value, lang) : formatInteger(Number(value || 0), lang)}
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color }) {
  const { lang } = useTranslate();
  return (
    <div style={{ ...cardStyle, position: "relative", overflow: "hidden", minWidth: 0, minHeight: 112, padding: 14, borderRadius: 16, boxShadow: "0 3px 12px color-mix(in srgb, var(--aps-brand-800) 3%, transparent)", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, position: "relative" }}>
        <div style={{ width: 33, height: 33, flexShrink: 0, borderRadius: 10, display: "grid", placeItems: "center", background: "var(--aps-surface-soft)", color }}>{icon}</div>
        <div style={{ color: theme.colors.textSecondary, fontSize: 10, lineHeight: 1.4, fontWeight: 750 }}>{title}</div>
      </div>
      <div style={{ position: "relative", color: theme.colors.text, fontSize: "clamp(21px, 2.2vw, 27px)", lineHeight: 1.1, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{formatInteger(value, lang)}</div>
    </div>
  );
}

function CellWithIcon({ icon, text }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
      <span style={{ display: "inline-flex", color: "var(--aps-brand-600)", flexShrink: 0 }}>{icon}</span>
      <span style={{ color: "var(--aps-brand-800)", fontWeight: 650, overflowWrap: "anywhere" }}>{text}</span>
    </div>
  );
}

function Th({ children, width }) {
  return <th style={{ width, padding: "12px 13px", background: "var(--aps-surface)", borderBottom: `1px solid ${theme.colors.border}`, color: "var(--aps-brand-600)", whiteSpace: "nowrap", textAlign: "start", fontSize: 10, fontWeight: 850 }}>{children}</th>;
}

function Td({ children, center = false }) {
  return <td style={{ padding: "12px 13px", borderBottom: `1px solid ${theme.colors.borderLight}`, whiteSpace: "nowrap", fontSize: 11, fontWeight: 650, color: theme.colors.text, textAlign: center ? "center" : "start", verticalAlign: "middle" }}>{children}</td>;
}
