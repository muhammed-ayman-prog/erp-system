import { formatInteger } from "../utils/numberFormat";
import AsyncActionButton from "../components/ui/AsyncActionButton";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
} from "firebase/firestore";

import { db } from "../firebaseDb";
import LogsStats from "../components/logs/LogsStats";
import LogsFilters from "../components/logs/LogsFilters";
import LogsTable from "../components/logs/LogsTable";
import normalizeLog from "../utils/logs/normalizeLog";
import { useTranslate } from "../useTranslate";
import { getBusinessDateKey } from "../utils/businessDay";
import { localizeNotificationError } from "../utils/notificationLocalization";

const PAGE_SIZE = 50;

function normalizeSnapshot(snapshot) {
  return snapshot.docs.map((document) =>
    normalizeLog({ id: document.id, ...document.data() })
  );
}

export default function Logs() {
  const { t, lang } = useTranslate();
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [lastVisibleDoc, setLastVisibleDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    let active = true;

    const loadFirstPage = async () => {
      setLoading(true);
      setLoadError("");
      try {
        const firstPageQuery = query(
          collection(db, "logs"),
          orderBy("createdAt", "desc"),
          limit(PAGE_SIZE)
        );
        const snapshot = await getDocs(firstPageQuery);
        if (!active) return;

        setLogs(normalizeSnapshot(snapshot));
        setLastVisibleDoc(snapshot.docs[snapshot.docs.length - 1] || null);
        setHasMore(snapshot.size === PAGE_SIZE);
      } catch (error) {
        console.error("Unable to load audit logs:", error);
        if (active) {
          setLoadError(error || new Error("Unable to load audit logs"));
          setHasMore(false);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadFirstPage();
    return () => {
      active = false;
    };
  }, []);

  const handleLoadMore = async () => {
    if (!lastVisibleDoc || !hasMore || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadError("");

    try {
      const nextPageQuery = query(
        collection(db, "logs"),
        orderBy("createdAt", "desc"),
        startAfter(lastVisibleDoc),
        limit(PAGE_SIZE)
      );
      const snapshot = await getDocs(nextPageQuery);
      const nextLogs = normalizeSnapshot(snapshot);

      setLogs((currentLogs) => {
        const existingIds = new Set(currentLogs.map((log) => log.id));
        return [
          ...currentLogs,
          ...nextLogs.filter((log) => !existingIds.has(log.id)),
        ];
      });
      if (snapshot.docs.length > 0) {
        setLastVisibleDoc(snapshot.docs[snapshot.docs.length - 1]);
      }
      setHasMore(snapshot.size === PAGE_SIZE);
    } catch (error) {
      console.error("Unable to load more audit logs:", error);
      setLoadError(error || new Error("Unable to load more audit logs"));
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  };

  const filteredLogs = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesModule = moduleFilter === "all" || log.module === moduleFilter;
      const matchesAction = actionFilter === "all" || log.action === actionFilter;
      const matchesStatus = statusFilter === "all" || log.status === statusFilter;
      const searchText = [
        log.action,
        log.module,
        log.targetName,
        log.targetId,
        log.performedByName,
        log.branchName,
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesModule && matchesAction && matchesStatus && searchText.includes(normalizedSearch);
    });
  }, [logs, search, moduleFilter, actionFilter, statusFilter]);

  const todayBusinessDate = getBusinessDateKey(new Date());
  const todayLogs = filteredLogs.filter((log) =>
    getBusinessDateKey(log.createdAt) === todayBusinessDate
  ).length;
  const failedLogs = filteredLogs.filter((log) => log.status === "error").length;

  const isArabic = lang === "ar";

  return (
    <div
      style={{
        padding: "24px",
        display: "flex",
        flexDirection: "column",
        gap: "20px",
      }}
    >
      <h1 style={{ fontSize: "28px", fontWeight: "700" }}>{t("logs.title")}</h1>

      <LogsStats
        totalLogs={filteredLogs.length}
        todayLogs={todayLogs}
        failedLogs={failedLogs}
      />

      <LogsFilters
        logs={logs}
        search={search}
        setSearch={setSearch}
        moduleFilter={moduleFilter}
        setModuleFilter={setModuleFilter}
        actionFilter={actionFilter}
        setActionFilter={setActionFilter}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
      />

      <p style={{ margin: 0, color: "var(--aps-text-muted)", fontSize: "13px" }}>
        {isArabic
          ? `تم تحميل ${formatInteger(logs.length, lang)} سجل. البحث والفلاتر تطبق على السجلات المحمّلة فقط؛ حمّل المزيد للوصول إلى السجلات الأقدم.`
          : `${formatInteger(logs.length, lang)} records loaded. Search and filters apply to loaded records; load more to reach older entries.`}
      </p>

      {loading ? (
        <div style={{ padding: "32px", textAlign: "center", color: "var(--aps-text-muted)" }}>
          {isArabic ? "جاري تحميل سجل النشاط..." : "Loading audit logs..."}
        </div>
      ) : (
        <LogsTable logs={filteredLogs} />
      )}

      {loadError && (
        <div
          role="alert"
          style={{ color: "var(--aps-danger, #dc2626)", fontSize: "13px", textAlign: "center" }}
        >
          {isArabic ? "تعذر تحميل بعض السجلات: " : "Unable to load audit logs: "}
          {localizeNotificationError(loadError, lang)}
        </div>
      )}

      {!loading && hasMore && (
        <div style={{ display: "flex", justifyContent: "center" }}>
          <AsyncActionButton
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            style={{
              minHeight: "42px",
              padding: "0 22px",
              border: "1px solid var(--aps-border)",
              borderRadius: "10px",
              background: "var(--aps-surface)",
              color: "var(--aps-text)",
              fontWeight: 700,
              cursor: loadingMore ? "wait" : "pointer",
              opacity: loadingMore ? 0.65 : 1,
            }}
          >
            {loadingMore
              ? (isArabic ? "جاري التحميل..." : "Loading...")
              : (isArabic ? "تحميل 50 سجل إضافي" : "Load 50 more records")}
          </AsyncActionButton>
        </div>
      )}
    </div>
  );
}
