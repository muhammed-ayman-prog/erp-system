import { formatInteger } from "../utils/numberFormat";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebaseDb";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../store/useAuth";
import { useApp } from "../store/useApp";
import timeAgo from "../utils/timeAgo";
import { localizedAlert, localizedConfirm } from "../utils/localizedDialogs";

const getNotificationIcon = (type) => {
  if (type === "DAILY_CLOSING_MISMATCH") return AlertTriangle;
  if (type === "TRANSFER_REQUEST_APPROVED") return CheckCircle2;
  if (type === "TRANSFER_REQUEST_REJECTED") return XCircle;
  return ArrowLeftRight;
};

const readStorage = (userId) => {
  if (!userId || typeof window === "undefined") return [];
  try {
    const scopedValue = localStorage.getItem(`readNotifications:${userId}`);
    const value = JSON.parse(
      scopedValue ?? localStorage.getItem("readNotifications") ?? "[]"
    );
    return Array.isArray(value)
      ? value.filter((id) => typeof id === "string" && id.startsWith("system_"))
      : [];
  } catch {
    return [];
  }
};

const getMobileDropdownPosition = (trigger) => {
  if (
    !trigger ||
    typeof window === "undefined" ||
    window.innerWidth > 600
  ) {
    return null;
  }

  const triggerRect = trigger.getBoundingClientRect();
  const viewportWidth = document.documentElement?.clientWidth || window.innerWidth;
  const viewportHeight = window.visualViewport?.height || window.innerHeight;
  const viewportMargin = 12;
  const gap = 10;

  const width = Math.max(0, Math.min(380, viewportWidth - viewportMargin * 2));
  const maxLeft = Math.max(viewportMargin, viewportWidth - width - viewportMargin);
  const left = Math.min(
    maxLeft,
    Math.max(viewportMargin, triggerRect.right - width)
  );

  const availableBelow = viewportHeight - triggerRect.bottom - gap - viewportMargin;
  const availableAbove = triggerRect.top - gap - viewportMargin;
  let top;
  let maxHeight;

  if (availableBelow >= 180) {
    top = triggerRect.bottom + gap;
    maxHeight = Math.min(520, availableBelow);
  } else if (availableAbove >= 180) {
    maxHeight = Math.min(520, availableAbove);
    top = triggerRect.top - gap - maxHeight;
  } else {
    // On very short viewports, keep the panel fully on-screen rather than
    // allowing it to overflow horizontally or vertically.
    top = viewportMargin;
    maxHeight = Math.max(160, viewportHeight - viewportMargin * 2);
  }

  return {
    position: "fixed",
    top: Math.max(viewportMargin, top),
    left,
    width,
    maxHeight,
    boxSizing: "border-box",
  };
};

export default function Notifications() {
  const { user } = useAuth();
  const { lang } = useApp();
  const navigate = useNavigate();
  const isArabic = lang === "ar";

  const [notifications, setNotifications] = useState([]);
  const [readIds, setReadIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);
  const [deletingIds, setDeletingIds] = useState([]);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const dropdownRef = useRef(null);
  const notificationButtonRef = useRef(null);
  const [mobileDropdownPosition, setMobileDropdownPosition] = useState(null);
  const previousIdsRef = useRef(new Set());
  const hasLoadedRef = useRef(false);
  const lastSoundTimeRef = useRef(0);

  useEffect(() => {
    setReadIds(readStorage(user?.uid));
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) {
      setNotifications([]);
      setLoading(false);
      previousIdsRef.current = new Set();
      hasLoadedRef.current = false;
      return undefined;
    }

    setLoading(true);
    previousIdsRef.current = new Set();
    hasLoadedRef.current = false;

    const notificationsQuery = query(
      collection(db, "notifications"),
      where("userId", "==", user.uid)
    );

    const unsubscribe = onSnapshot(
      notificationsQuery,
      (snapshot) => {
        const items = snapshot.docs
          .map((document) => ({
            id: `system_${document.id}`,
            firestoreId: document.id,
            ...document.data(),
          }))
          .filter((item) => item.status !== "superseded")
          .filter((item) =>
            item.kind === "transfer" ||
            String(item.type || "").startsWith("TRANSFER_") ||
            item.kind === "daily_closing" ||
            item.type === "DAILY_CLOSING_MISMATCH"
          );

        const currentIds = new Set(snapshot.docs.map((document) => document.id));
        if (hasLoadedRef.current) {
          const hasNewUnread = items.some(
            (item) => !previousIdsRef.current.has(item.firestoreId) && item.read !== true
          );
          const now = Date.now();
          if (hasNewUnread && now - lastSoundTimeRef.current > 3000) {
            const audio = new Audio("/notification.mp3");
            audio.play().catch(() => {});
            lastSoundTimeRef.current = now;
          }
        }

        previousIdsRef.current = currentIds;
        hasLoadedRef.current = true;
        items.sort((a, b) => {
          const aTime = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
          const bTime = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
          return bTime - aTime;
        });
        setNotifications(items);
        setLoading(false);
      },
      (error) => {
        console.error("Failed to load transfer notifications:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!showNotifications) {
      setMobileDropdownPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      setMobileDropdownPosition(
        getMobileDropdownPosition(notificationButtonRef.current)
      );
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    const visualViewport = window.visualViewport;
    visualViewport?.addEventListener("resize", updatePosition);
    visualViewport?.addEventListener("scroll", updatePosition);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      visualViewport?.removeEventListener("resize", updatePosition);
      visualViewport?.removeEventListener("scroll", updatePosition);
    };
  }, [showNotifications]);

  const allNotifications = useMemo(
    () => notifications.map((notification) => ({
      ...notification,
      isRead: notification.read === true || readIds.includes(notification.id),
    })),
    [notifications, readIds]
  );

  const unreadCount = allNotifications.filter((notification) => !notification.isRead).length;

  const persistReadIds = (nextIds) => {
    setReadIds(nextIds);
    if (!user?.uid || typeof window === "undefined") return;
    try {
      localStorage.setItem(`readNotifications:${user.uid}`, JSON.stringify(nextIds));
    } catch (error) {
      console.warn("Could not persist notification read state:", error);
    }
  };

  const markAsRead = (notificationId) => {
    if (!notificationId) return;
    persistReadIds([...new Set([...readIds, notificationId])]);
  };

  const markAllAsRead = () => {
    persistReadIds([...new Set([...readIds, ...allNotifications.map((item) => item.id)])]);
  };

  const removeReadState = (firestoreIds) => {
    if (!user?.uid || typeof window === "undefined") return;
    const removedIds = new Set(firestoreIds.map((id) => `system_${id}`));
    const next = readStorage(user.uid).filter((id) => !removedIds.has(id));
    setReadIds(next);
    try {
      localStorage.setItem(`readNotifications:${user.uid}`, JSON.stringify(next));
    } catch (error) {
      console.warn("Could not update notification read state:", error);
    }
  };

  const deleteNotification = async (notification) => {
    const firestoreId = notification?.firestoreId;
    if (!firestoreId || isClearingAll || deletingIds.includes(firestoreId)) return;

    const confirmed = localizedConfirm(
      isArabic ? "هل تريد حذف هذا الإشعار؟" : "Delete this notification?"
    );
    if (!confirmed) return;

    setDeletingIds((current) => [...current, firestoreId]);
    try {
      await deleteDoc(doc(db, "notifications", firestoreId));
      setNotifications((current) => current.filter((item) => item.firestoreId !== firestoreId));
      removeReadState([firestoreId]);
    } catch (error) {
      console.error("Failed to delete notification:", error);
      localizedAlert(
        isArabic
          ? "تعذر حذف الإشعار. تحقق من الاتصال والصلاحيات ثم حاول مرة أخرى."
          : "Could not delete the notification. Check your connection and permissions, then try again."
      );
    } finally {
      setDeletingIds((current) => current.filter((id) => id !== firestoreId));
    }
  };

  const clearAllNotifications = async () => {
    const firestoreIds = allNotifications
      .map((notification) => notification.firestoreId)
      .filter(Boolean);
    if (!firestoreIds.length || isClearingAll || deletingIds.length > 0) return;

    const confirmed = localizedConfirm(
      isArabic
        ? "هل تريد حذف كل الإشعارات الحالية؟ لن يؤثر ذلك على طلبات التحويل أو سجلات العمليات."
        : "Delete all current notifications? This will not affect transfer requests or transaction records."
    );
    if (!confirmed) return;

    setIsClearingAll(true);
    try {
      // Firestore batches are limited to 500 writes; keep a safety margin.
      for (let index = 0; index < firestoreIds.length; index += 450) {
        const chunk = firestoreIds.slice(index, index + 450);
        const batch = writeBatch(db);
        chunk.forEach((id) => batch.delete(doc(db, "notifications", id)));
        await batch.commit();

        const deletedIds = new Set(chunk);
        setNotifications((current) =>
          current.filter((item) => !deletedIds.has(item.firestoreId))
        );
        removeReadState(chunk);
      }
    } catch (error) {
      console.error("Failed to clear notifications:", error);
      localizedAlert(
        isArabic
          ? "تعذر مسح كل الإشعارات. تم حذف ما نجح فقط؛ حدّث القائمة وحاول مرة أخرى."
          : "Could not clear all notifications. Successfully deleted items were removed; refresh the list and try again."
      );
    } finally {
      setIsClearingAll(false);
    }
  };

  const openNotification = (notification) => {
    markAsRead(notification.id);
    setShowNotifications(false);

    if (notification.type === "DAILY_CLOSING_MISMATCH") {
      const branchId = String(notification.branchId || "").trim();
      const businessDate = String(notification.businessDate || "").trim();
      const params = new URLSearchParams();
      if (branchId) params.set("branchId", branchId);
      if (businessDate) params.set("businessDate", businessDate);
      const queryString = params.toString();
      navigate(`/daily-closing-history${queryString ? `?${queryString}` : ""}`);
      return;
    }

    const requestId = notification.relatedId || notification.requestId;
    navigate(requestId
      ? `/operations?transferRequest=${encodeURIComponent(requestId)}`
      : "/operations"
    );
  };

  return (
    <div
      ref={dropdownRef}
      dir={isArabic ? "rtl" : "ltr"}
      style={{ position: "relative", display: "inline-flex", flex: "0 0 auto" }}
    >
      <button
        ref={notificationButtonRef}
        type="button"
        aria-label={isArabic ? "الإشعارات" : "Notifications"}
        aria-expanded={showNotifications}
        aria-haspopup="menu"
        onClick={() => {
          const nextOpen = !showNotifications;
          setMobileDropdownPosition(
            nextOpen
              ? getMobileDropdownPosition(notificationButtonRef.current)
              : null
          );
          setShowNotifications(nextOpen);
        }}
        style={{
          position: "relative",
          width: 40,
          height: 40,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          border: "1px solid var(--aps-border)",
          borderRadius: 12,
          background: showNotifications ? "var(--aps-primary-soft)" : "var(--aps-surface)",
          color: showNotifications ? "var(--aps-primary)" : "var(--aps-text-secondary)",
          cursor: "pointer",
          transition: "background 160ms ease, border-color 160ms ease, color 160ms ease",
        }}
      >
        <Bell size={18} strokeWidth={1.9} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-label={isArabic ? `${formatInteger(unreadCount, lang)} إشعار غير مقروء` : `${formatInteger(unreadCount, lang)} unread notifications`}
            style={{
              position: "absolute",
              top: -5,
              insetInlineEnd: -5,
              minWidth: 18,
              height: 18,
              padding: "0 4px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: "2px solid var(--aps-surface)",
              borderRadius: 999,
              background: "var(--aps-danger)",
              color: "#FFFFFF",
              fontSize: 10,
              lineHeight: 1,
              fontWeight: 750,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatInteger(unreadCount, lang)}
          </span>
        )}
      </button>

      {showNotifications && (
        <section
          role="menu"
          aria-label={isArabic ? "الإشعارات" : "Notifications"}
          style={{
            ...(mobileDropdownPosition || {
              position: "absolute",
              insetInlineEnd: 0,
              top: "calc(100% + 10px)",
              width: "min(380px, calc(100vw - 24px))",
              maxHeight: "min(520px, calc(100vh - 110px))",
            }),
            zIndex: 99999,
            overflowY: "auto",
            overscrollBehavior: "contain",
            padding: 12,
            border: "1px solid var(--aps-border)",
            borderRadius: 16,
            background: "var(--aps-surface)",
            boxShadow: "var(--aps-shadow-lg)",
          }}
        >
          <header
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "2px 2px 11px",
              borderBottom: "1px solid var(--aps-divider)",
            }}
          >
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: "block", color: "var(--aps-text)", fontSize: 14 }}>
                {isArabic ? "الإشعارات" : "Notifications"}
              </strong>
              <span style={{ display: "block", marginTop: 3, color: "var(--aps-text-muted)", fontSize: 11 }}>
                {isArabic ? `${formatInteger(unreadCount, lang)} غير مقروء` : `${formatInteger(unreadCount, lang)} unread`}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flex: "0 0 auto" }}>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "7px 9px",
                    border: "1px solid var(--aps-border)",
                    borderRadius: 9,
                    background: "var(--aps-surface-soft)",
                    color: "var(--aps-text-secondary)",
                    fontSize: 11,
                    fontWeight: 650,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  <CheckCheck size={14} />
                  {isArabic ? "تحديد كمقروء" : "Mark read"}
                </button>
              )}
              {allNotifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllNotifications}
                  disabled={isClearingAll || deletingIds.length > 0}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "7px 9px",
                    border: "1px solid var(--aps-danger-border, var(--aps-border))",
                    borderRadius: 9,
                    background: "var(--aps-danger-soft, var(--aps-surface-soft))",
                    color: "var(--aps-danger)",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: isClearingAll || deletingIds.length > 0 ? "wait" : "pointer",
                    opacity: isClearingAll || deletingIds.length > 0 ? 0.65 : 1,
                    whiteSpace: "nowrap",
                  }}
                >
                  {isClearingAll ? <LoaderCircle size={14} className="aps-spin" /> : <Trash2 size={14} />}
                  {isArabic ? "مسح الكل" : "Clear all"}
                </button>
              )}
            </div>
          </header>

          {loading ? (
            <div style={{ padding: "28px 12px", textAlign: "center", color: "var(--aps-text-muted)", fontSize: 12 }}>
              {isArabic ? "جاري تحميل الإشعارات..." : "Loading notifications..."}
            </div>
          ) : allNotifications.length === 0 ? (
            <div style={{ padding: "32px 14px", textAlign: "center", color: "var(--aps-text-muted)" }}>
              <BellOff size={24} style={{ marginBottom: 9, opacity: 0.65 }} />
              <strong style={{ display: "block", color: "var(--aps-text-secondary)", fontSize: 13 }}>
                {isArabic ? "لا توجد إشعارات حتى الآن" : "No notifications yet"}
              </strong>
              <span style={{ display: "block", marginTop: 5, fontSize: 11 }}>
                {isArabic ? "ستظهر هنا آخر التحديثات والتنبيهات الخاصة بحسابك" : "Updates and alerts for your account will appear here"}
              </span>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8, paddingTop: 10 }}>
              {allNotifications.map((notification) => {
                const NotificationIcon = getNotificationIcon(notification.type);
                const isApproved = notification.type === "TRANSFER_REQUEST_APPROVED";
                const isRejected = notification.type === "TRANSFER_REQUEST_REJECTED";
                const isDailyClosingMismatch = notification.type === "DAILY_CLOSING_MISMATCH";
                const iconColor = isDailyClosingMismatch || isRejected
                  ? "#B42318"
                  : isApproved ? "#067647" : "#175CD3";
                const iconBackground = isDailyClosingMismatch || isRejected
                  ? "#FEF3F2"
                  : isApproved ? "#ECFDF3" : "#EFF8FF";
                const title = isArabic
                  ? notification.titleAr || (isDailyClosingMismatch ? "تقفيل يومية غير مطابق" : "إشعار تحويل بضاعة")
                  : notification.titleEn || (isDailyClosingMismatch ? "Daily closing mismatch" : "Stock transfer notification");
                const message = isArabic
                  ? notification.messageAr || (isDailyClosingMismatch
                    ? `فرع ${notification.branchName || ""} أقفل يومية غير مطابقة.`
                    : "تم تحديث حالة طلب تحويل البضاعة.")
                  : notification.messageEn || (isDailyClosingMismatch
                    ? `${notification.branchName || "The branch"} closed a daily closing that does not match.`
                    : "A stock transfer request has been updated.");

                return (
                  <div
                    key={notification.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(0, 1fr) 34px",
                      alignItems: "center",
                      gap: 5,
                      padding: 5,
                      border: `1px solid ${notification.isRead ? "var(--aps-border)" : "var(--aps-primary-border)"}`,
                      borderRadius: 12,
                      background: notification.isRead ? "var(--aps-surface)" : "var(--aps-primary-soft)",
                    }}
                  >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openNotification(notification)}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "36px minmax(0, 1fr)",
                      alignItems: "start",
                      gap: 10,
                      width: "100%",
                      padding: 6,
                      border: 0,
                      borderRadius: 8,
                      background: "transparent",
                      color: "inherit",
                      textAlign: "start",
                      cursor: "pointer",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 36,
                        height: 36,
                        display: "grid",
                        placeItems: "center",
                        borderRadius: 11,
                        background: iconBackground,
                        color: iconColor,
                      }}
                    >
                      <NotificationIcon size={17} strokeWidth={2} />
                    </span>
                    <span style={{ display: "block", minWidth: 0 }}>
                      <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <strong style={{ color: "var(--aps-text)", fontSize: 12, lineHeight: 1.5 }}>
                          {title}
                        </strong>
                        {!notification.isRead && (
                          <span
                            aria-label={isArabic ? "جديد" : "New"}
                            style={{ width: 7, height: 7, flex: "0 0 7px", borderRadius: "50%", background: "var(--aps-primary)" }}
                          />
                        )}
                      </span>
                      <span style={{ display: "block", marginTop: 4, color: "var(--aps-text-secondary)", fontSize: 11, lineHeight: 1.65, overflowWrap: "anywhere" }}>
                        {message}
                      </span>
                      <span style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 7, color: "var(--aps-text-muted)", fontSize: 10 }}>
                        <Clock3 size={11} />
                        {timeAgo(notification.createdAt, lang)}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNotification(notification)}
                    disabled={isClearingAll || deletingIds.includes(notification.firestoreId)}
                    aria-label={isArabic ? "حذف الإشعار" : "Delete notification"}
                    title={isArabic ? "حذف الإشعار" : "Delete notification"}
                    style={{
                      width: 32,
                      height: 32,
                      display: "grid",
                      placeItems: "center",
                      border: "1px solid transparent",
                      borderRadius: 9,
                      background: "transparent",
                      color: "var(--aps-text-muted)",
                      cursor: isClearingAll || deletingIds.includes(notification.firestoreId) ? "wait" : "pointer",
                      opacity: isClearingAll || deletingIds.includes(notification.firestoreId) ? 0.55 : 1,
                    }}
                  >
                    {deletingIds.includes(notification.firestoreId)
                      ? <LoaderCircle size={15} className="aps-spin" />
                      : <Trash2 size={15} />}
                  </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
