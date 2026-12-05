import { useEffect, useMemo, useState } from "react";
import { formatInteger } from "../../../utils/numberFormat";
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock3,
  ChevronDown,
  Package,
  ShieldCheck,
  UserRound,
  XCircle,
} from "lucide-react";
import AppCard from "../../../components/ui/AppCard";
import AppButton from "../../../components/ui/AppButton";
import { getBusinessDateKey, normalizeBusinessDateKey, businessDateKeyToUtcDate } from "../../../utils/businessDay";
import { localizeUnknownValue } from "../../../utils/displayLabels";

const STATUS_STYLES = {
  pending: {
    color: "#B54708",
    background: "#FFFAEB",
    border: "#FEDF89",
    icon: Clock3,
  },
  approved: {
    color: "#067647",
    background: "#ECFDF3",
    border: "#ABEFC6",
    icon: CheckCircle2,
  },
  rejected: {
    color: "#B42318",
    background: "#FEF3F2",
    border: "#FECDCA",
    icon: XCircle,
  },
};

const getLocalDateKey = (value) => getBusinessDateKey(value);

const formatDate = (value, lang) => {
  if (!value) return "—";
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const formatDateOnly = (value, lang) => {
  if (!value) return "—";
  const businessDateKey = normalizeBusinessDateKey(value);
  const date = businessDateKey
    ? businessDateKeyToUtcDate(businessDateKey)
    : value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "long",
    timeZone: businessDateKey ? "UTC" : "Africa/Cairo",
  }).format(date);
};

const getRoleLabel = (role, lang, t) => {
  const ar = {
    owner: "المالك",
    supervisor: "المشرف",
    branch_manager: "مدير الفرع",
    assistant_manager: "مساعد مدير الفرع",
    sales: "المبيعات",
  };
  const en = {
    owner: "Owner",
    supervisor: "Supervisor",
    branch_manager: "Branch Manager",
    assistant_manager: "Assistant Manager",
    sales: "Sales",
  };

  return (lang === "ar" ? ar : en)[role] || localizeUnknownValue(role || "—", t);
};

export default function TransferRequestsPanel({
  user,
  requests = [],
  focusRequestId = "",
  loading = false,
  branches = [],
  products = [],
  getBranchName,
  lang = "ar",
  t,
  actionLoadingId,
  onApprove,
  onReject,
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [isExpanded, setIsExpanded] = useState(() => Boolean(focusRequestId));

  // Reset the panel view when a different focused request arrives or the
  // subscribed request count changes. A guarded render-time state adjustment
  // avoids cascading state updates from an effect.
  const focusResetKey = focusRequestId ? `${focusRequestId}:${requests.length}` : "";
  const [lastFocusResetKey, setLastFocusResetKey] = useState(focusResetKey);

  if (focusResetKey !== lastFocusResetKey) {
    setLastFocusResetKey(focusResetKey);
    if (focusResetKey) {
      setIsExpanded(true);
      setStatusFilter("all");
    }
  }

  useEffect(() => {
    if (!focusRequestId) return undefined;
    const timeoutId = window.setTimeout(() => {
      document.getElementById(`transfer-request-${focusRequestId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 250);
    return () => window.clearTimeout(timeoutId);
  }, [focusRequestId, requests.length]);
  const isArabic = lang === "ar";
  const direction = isArabic ? "rtl" : "ltr";
  const pendingCount = requests.filter((request) => (request.status || "pending") === "pending").length;
  const approvedCount = requests.filter((request) => request.status === "approved").length;
  const rejectedCount = requests.filter((request) => request.status === "rejected").length;

  const branchNames = useMemo(
    () => Object.fromEntries(
      branches.map((branch) => [
        branch.id,
        getBranchName ? getBranchName(branch.id) : branch.name,
      ])
    ),
    [branches, getBranchName]
  );

  const productNames = useMemo(
    () => Object.fromEntries(products.map((product) => [product.id, product.name])),
    [products]
  );

  const canReview = (request) =>
    user?.uid !== request.requestedBy &&
    (user?.role === "owner" || (
      user?.role === "supervisor" &&
      request.requestedByRole === "branch_manager"
    ));

  const sortedRequests = [...requests].sort((a, b) => {
    const statusOrder = { pending: 0, approved: 1, rejected: 2 };
    const statusDifference = (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3);
    if (statusDifference) return statusDifference;

    const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || a.requestedAt || 0);
    const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || b.requestedAt || 0);
    return dateB - dateA;
  });

  const visibleRequests = sortedRequests.filter((request) => {
    const requestStatus = request.status || "pending";
    return statusFilter === "all" || requestStatus === statusFilter;
  });
  const displayedRequests = (() => {
    const firstPage = visibleRequests.slice(0, 50);
    const focusedRequest = focusRequestId
      ? visibleRequests.find((request) => request.id === focusRequestId)
      : null;
    if (focusedRequest && !firstPage.some((request) => request.id === focusRequestId)) {
      return [focusedRequest, ...firstPage.slice(0, 49)];
    }
    return firstPage;
  })();

  const filters = [
    { id: "all", label: isArabic ? "الكل" : "All", count: requests.length },
    { id: "pending", label: t("operations.pending"), count: pendingCount },
    { id: "approved", label: t("operations.approved"), count: approvedCount },
    { id: "rejected", label: t("operations.rejected"), count: rejectedCount },
  ];

  return (
    <AppCard
      padding="lg"
      radius="lg"
      shadow="sm"
      style={{
        marginTop: 20,
        border: "1px solid #E4E7EC",
        background: "#FFFFFF",
        borderRadius: 18,
      }}
    >
      <section dir={direction}>
        <header
          style={{
            paddingBottom: isExpanded ? 16 : 0,
            borderBottom: isExpanded ? "1px solid #EAECF0" : "none",
          }}
        >
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls="operations-transfer-requests-content"
            onClick={() => setIsExpanded((current) => !current)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              width: "100%",
              padding: 0,
              border: 0,
              background: "transparent",
              textAlign: "inherit",
              cursor: "pointer",
              color: "inherit",
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 42,
                  height: 42,
                  flex: "0 0 42px",
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 13,
                  color: "#175CD3",
                  background: "#EFF8FF",
                  border: "1px solid #D1E9FF",
                }}
              >
                <ArrowLeftRight size={19} strokeWidth={2} />
              </span>
              <span style={{ display: "block", minWidth: 0 }}>
                <span style={{ display: "block", margin: 0, fontSize: 18, lineHeight: 1.4, fontWeight: 750, color: "#101828" }}>
                  {user?.role === "owner" || user?.role === "supervisor"
                    ? t("operations.transferRequests")
                    : t("operations.myTransferRequests")}
                </span>
                <span style={{ display: "block", margin: "5px 0 0", color: "#667085", fontSize: 13, lineHeight: 1.6 }}>
                  {user?.role === "branch_manager"
                    ? t("operations.stockNotChangedUntilApproval")
                    : t("operations.transferApprovalHelp")}
                </span>
              </span>
            </span>

            <span style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, flexWrap: "wrap", flex: "0 0 auto" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  border: "1px solid #D1E9FF",
                  background: "#EFF8FF",
                  color: "#175CD3",
                  borderRadius: 999,
                  padding: "7px 11px",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <ClipboardList size={14} />
                {formatInteger(requests.length, lang)} {isArabic ? "طلب" : "requests"}
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  border: "1px solid #FEDF89",
                  background: "#FFFAEB",
                  color: "#B54708",
                  borderRadius: 999,
                  padding: "7px 11px",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <Clock3 size={14} />
                {formatInteger(pendingCount, lang)} {t("operations.pending")}
              </span>
              <span
                aria-hidden="true"
                style={{
                  width: 32,
                  height: 32,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 10,
                  background: isExpanded ? "#EFF4FF" : "#F9FAFB",
                  color: isExpanded ? "#175CD3" : "#667085",
                  border: "1px solid #EAECF0",
                  transition: "transform .2s ease, background .2s ease, color .2s ease",
                  transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                }}
              >
                <ChevronDown size={18} />
              </span>
            </span>
          </button>
        </header>

        {isExpanded && (
          <div id="operations-transfer-requests-content" style={{ paddingTop: 2 }}>
        <nav
          aria-label={isArabic ? "تصفية طلبات التحويل" : "Filter transfer requests"}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
            padding: "16px 0 4px",
          }}
        >
          {filters.map((filter) => {
            const active = statusFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setStatusFilter(filter.id)}
                aria-pressed={active}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  minHeight: 34,
                  padding: "6px 11px",
                  borderRadius: 999,
                  border: `1px solid ${active ? "#B2CCFF" : "#EAECF0"}`,
                  background: active ? "#EFF4FF" : "#FFFFFF",
                  color: active ? "#1849A9" : "#475467",
                  fontSize: 12,
                  fontWeight: active ? 700 : 600,
                  cursor: "pointer",
                  transition: "all .15s ease",
                }}
              >
                {filter.label}
                <span
                  style={{
                    minWidth: 19,
                    height: 19,
                    display: "inline-grid",
                    placeItems: "center",
                    borderRadius: 999,
                    padding: "0 5px",
                    background: active ? "#D1E0FF" : "#F2F4F7",
                    color: active ? "#1849A9" : "#667085",
                    fontSize: 10,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatInteger(filter.count, lang)}
                </span>
              </button>
            );
          })}
        </nav>

        {loading ? (
          <div style={{ display: "grid", placeItems: "center", gap: 10, padding: "38px 16px", color: "#667085" }}>
            <Clock3 size={22} />
            <span style={{ fontSize: 13 }}>{t("common.loading")}</span>
          </div>
        ) : visibleRequests.length === 0 ? (
          <div
            style={{
              display: "grid",
              placeItems: "center",
              textAlign: "center",
              gap: 8,
              padding: "38px 16px",
              border: "1px dashed #D0D5DD",
              borderRadius: 14,
              background: "#FCFCFD",
              marginTop: 12,
            }}
          >
            <div style={{ width: 44, height: 44, display: "grid", placeItems: "center", borderRadius: 14, background: "#F2F4F7", color: "#667085" }}>
              <ClipboardList size={21} />
            </div>
            <strong style={{ color: "#344054", fontSize: 14 }}>
              {t("operations.noTransferRequests")}
            </strong>
            <span style={{ color: "#98A2B3", fontSize: 12 }}>
              {isArabic ? "ستظهر الطلبات هنا عند إنشائها" : "New transfer requests will appear here"}
            </span>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
            {displayedRequests.map((request) => {
              const status = request.status || "pending";
              const statusLabel = status === "approved"
                ? t("operations.approved")
                : status === "rejected"
                  ? t("operations.rejected")
                  : t("operations.pending");
              const style = STATUS_STYLES[status] || STATUS_STYLES.pending;
              const StatusIcon = style.icon;
              const busy = actionLoadingId === request.id;
              const fromName = branchNames[request.fromBranch] || request.fromBranch || "—";
              const toName = branchNames[request.toBranch] || request.toBranch || "—";
              const productName = productNames[request.productId] || request.productName || request.productId || "—";
              const requestDate = request.createdAt || request.requestedAt;
              const effectiveTransferDate = request.transferDate || getLocalDateKey(requestDate);
              const isBackdated = !!request.transferDate && !!getLocalDateKey(requestDate) && request.transferDate < getLocalDateKey(requestDate);

              return (
                <article
                  key={request.id}
                  id={`transfer-request-${request.id}`}
                  style={{
                    display: "grid",
                    gap: 14,
                    padding: 16,
                    border: request.id === focusRequestId ? "1px solid #84ADFF" : "1px solid #EAECF0",
                    borderRadius: 15,
                    background: request.id === focusRequestId ? "#F5F8FF" : "#FFFFFF",
                    boxShadow: request.id === focusRequestId
                      ? "0 0 0 3px rgba(47, 111, 237, .10), 0 2px 8px rgba(16, 24, 40, .05)"
                      : "0 1px 2px rgba(16, 24, 40, .035)",
                    minWidth: 0,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                      <div style={{ width: 40, height: 40, flex: "0 0 40px", display: "grid", placeItems: "center", borderRadius: 12, background: "#F2F4F7", color: "#475467" }}>
                        <Package size={19} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
                          <strong style={{ color: "#101828", fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere" }}>
                            {productName}
                          </strong>
                          <span style={{ padding: "3px 8px", borderRadius: 999, background: "#F2F4F7", color: "#344054", fontWeight: 700, fontSize: 11, whiteSpace: "nowrap" }}>
                            × {formatInteger(request.qty, lang)}
                          </span>
                        </div>
                        <div style={{ marginTop: 3, color: "#667085", fontSize: 11 }}>
                          {isArabic ? "طلب تحويل مخزون" : "Inventory transfer request"}
                        </div>
                      </div>
                    </div>

                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        whiteSpace: "nowrap",
                        borderRadius: 999,
                        border: `1px solid ${style.border}`,
                        padding: "6px 10px",
                        background: style.background,
                        color: style.color,
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      <StatusIcon size={14} strokeWidth={2} />
                      {statusLabel}
                    </span>
                    {isBackdated && (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", borderRadius: 999, border: "1px solid #F2D3A5", padding: "6px 10px", background: "#FFF8EC", color: "#8A4B08", fontSize: 11, fontWeight: 700 }}>
                        <CalendarClock size={13} />
                        {t("operations.backdatedTransfer")}
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
                      alignItems: "center",
                      gap: 10,
                      padding: 12,
                      border: "1px solid #F2F4F7",
                      borderRadius: 12,
                      background: "#FCFCFD",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: "#98A2B3", fontSize: 10, fontWeight: 600, marginBottom: 4 }}>
                        {t("operations.fromBranch")}
                      </div>
                      <strong style={{ color: "#344054", fontSize: 12, overflowWrap: "anywhere" }}>{fromName}</strong>
                    </div>
                    <div style={{ width: 30, height: 30, display: "grid", placeItems: "center", borderRadius: 999, background: "#EFF4FF", color: "#175CD3" }}>
                      {isArabic ? <ArrowRight size={16} style={{ transform: "rotate(180deg)" }} /> : <ArrowRight size={16} />}
                    </div>
                    <div style={{ minWidth: 0, textAlign: isArabic ? "left" : "right" }}>
                      <div style={{ color: "#98A2B3", fontSize: 10, fontWeight: 600, marginBottom: 4 }}>
                        {t("operations.toBranch")}
                      </div>
                      <strong style={{ color: "#344054", fontSize: 12, overflowWrap: "anywhere" }}>{toName}</strong>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 18px", color: "#667085", fontSize: 11 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <UserRound size={14} />
                      <span>{localizeUnknownValue(request.requestedByName || "—", t)}</span>
                      <span style={{ color: "#98A2B3" }}>· {getRoleLabel(request.requestedByRole, lang, t)}</span>
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <CalendarClock size={14} />
                      <span>{t("operations.transferDate")}: <strong>{formatDateOnly(effectiveTransferDate, lang)}</strong></span>
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Clock3 size={14} />
                      <span>{t("operations.requestCreatedAt")}: {formatDate(requestDate, lang)}</span>
                    </span>
                  </div>

                  {status === "approved" && request.approvedByName && (
                    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 11px", borderRadius: 10, background: "#F0FDF4", color: "#027A48", fontSize: 11 }}>
                      <ShieldCheck size={15} />
                      <span>{t("operations.approvedBy")}: <strong>{request.approvedByName}</strong></span>
                    </div>
                  )}

                  {status === "rejected" && (request.rejectedByName || request.rejectionNote) && (
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "9px 11px", borderRadius: 10, background: "#FEF3F2", color: "#B42318", fontSize: 11, lineHeight: 1.6 }}>
                      <XCircle size={15} style={{ flex: "0 0 auto", marginTop: 1 }} />
                      <span>
                        {request.rejectedByName ? `${t("operations.rejectedBy")}: ${request.rejectedByName}` : t("operations.rejected")}
                        {request.rejectionNote ? ` — ${request.rejectionNote}` : ""}
                      </span>
                    </div>
                  )}

                  {status === "pending" && canReview(request) && (
                    <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap", paddingTop: 2 }}>
                      <AppButton
                        type="button"
                        size="sm"
                        variant="primary"
                        loading={busy}
                        disabled={!!actionLoadingId && !busy}
                        onClick={() => onApprove(request)}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                          <CheckCircle2 size={15} />
                          {t("operations.approveRequest")}
                        </span>
                      </AppButton>
                      <AppButton
                        type="button"
                        size="sm"
                        variant="danger"
                        loading={busy}
                        disabled={!!actionLoadingId && !busy}
                        onClick={() => onReject(request)}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                          <XCircle size={15} />
                          {t("operations.rejectRequest")}
                        </span>
                      </AppButton>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
          </div>
        )}
      </section>
    </AppCard>
  );
}
