import { Bell, BellOff, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, useRef } from "react";
import { db } from "../firebaseDb";
import {
  collection,
  onSnapshot,
  getDocs,
  query,
  where
} from "firebase/firestore";
import { useApp } from "../store/useApp";
import { useNavigate }
from "react-router-dom";
import timeAgo from
"../utils/timeAgo";
import { useAuth } from "../store/useAuth";
import { useTranslate } from "../useTranslate";
export default function Notifications() {
  const { user } = useAuth();
  const { selectedBranch, lang } = useApp();
  const { t } = useTranslate();
  const [notifications, setNotifications] = useState([]);
  const [systemNotificationsState, setSystemNotificationsState] = useState({
    userId: null,
    items: [],
  });
  const systemNotifications = systemNotificationsState.userId === user?.uid
    ? systemNotificationsState.items
    : [];
  const setSystemNotifications = useCallback((updater) => {
    setSystemNotificationsState((current) => {
      const currentItems = current.userId === user?.uid ? current.items : [];
      const nextItems = typeof updater === "function" ? updater(currentItems) : updater;
      return { userId: user?.uid || null, items: nextItems };
    });
  }, [user?.uid]);
  const [showNotif, setShowNotif] = useState(false);
  const [hiddenIds, setHiddenIds] = useState([]); //  حل Clear All
  const [readIds, setReadIds] =
  useState(() => {

    const saved =
      localStorage.getItem(
        "readNotifications"
      );

    return saved
      ? JSON.parse(saved)
      : [];

});
  const dropdownRef = useRef(null);
  const prevCount = useRef(0);
  const lastSoundTime =
  useRef(0);
  const navigate = useNavigate();
  
  //  صوت
  const playSound = () => {
    const audio = new Audio("/notification.mp3");
    audio.play().catch(() => {});
  };

  const branchesRef = useRef({});
  const [branchesById, setBranchesById] = useState({});

  const productsRef = useRef({});
  //  Real-time
  useEffect(() => {
    let isMounted = true;
    const stockQuery =

selectedBranch === "all" &&
user?.role === "owner"

  ? query(
      collection(db, "stock")
    )

  : query(
      collection(db, "stock"),

      where(
        "branchId",
        "==",
        selectedBranch
      )
    );

const unsubscribe = onSnapshot(
  stockQuery, (snapshot) => {
      const processData = async () => {

        const latestStock = {};
snapshot.forEach(doc => {
  const data = doc.data();

  const key = JSON.stringify({
  productId: data.productId,
  branchId: data.branchId
});
  const existing = latestStock[key];

  const currentTime =
    data.createdAt?.seconds || 0;

  const existingTime =
    existing?.createdAt?.seconds || 0;

  if (
      !existing ||
      currentTime > existingTime ||
      data.after !== existing?.after //  أهم سطر
    ) {
    latestStock[key] = data;
      }
    });

        if (Object.keys(productsRef.current).length === 0) {
          const snap = await getDocs(collection(db, "products"));
          snap.forEach(doc => {
            productsRef.current[doc.id] = doc.data();
          });
        }

        //  تحميل الفروع
        if (Object.keys(branchesRef.current).length === 0) {
          const snap = await getDocs(collection(db, "branches"));
          const loadedBranches = {};
          snap.forEach((doc) => {
            const branch = doc.data();
            branchesRef.current[doc.id] = branch;
            loadedBranches[doc.id] = branch;
          });
          setBranchesById(loadedBranches);
        }
        const stockByProduct = {};

        Object.values(latestStock).forEach(data => {
          if (!stockByProduct[data.productId]) {
            stockByProduct[data.productId] = [];
          }
          stockByProduct[data.productId].push(data);
        });

        let alerts = Object.entries(productsRef.current).map(([productId, p]) => {

          //  دور على كل الفروع لهذا المنتج
          const relatedStock = stockByProduct[productId] || [];

          
          if (relatedStock.length === 0) return [];
          
          //  لكل فرع
          return relatedStock.map((data) => {
            const branchId = data.branchId;
            const qty = Number(data.after || data.quantity || 0);

            const category = p.category?.trim().toLowerCase() || "";
            const sub = p.subCategory?.trim().toLowerCase() || "";

            let priority = null;

            if (qty === 0) {
              priority = "high";
            } else if (
              category.includes("french") ||
              category.includes("oriental") ||
              category.includes("musk")
            ) {
              if (qty < 20) priority = "high";
              else if (qty < 35) priority = "medium";
              else if (qty < 50) priority = "low";
            } else if (sub.includes("bottle")) {
              if (qty < 10) priority = "high";
              else if (qty < 20) priority = "medium";
              else if (qty < 30) priority = "low";
            } else if (sub.includes("box")) {
              if (qty < 5) priority = "high";
              else if (qty < 8) priority = "medium";
              else if (qty < 10) priority = "low";
            } else if (sub.includes("sample")) {
              if (qty < 5) priority = "high";
              else if (qty < 8) priority = "medium";
              else if (qty < 10) priority = "low";
            }

            return {
              id: `${productId}_${branchId}`,
              productId,
              branchId,
              name: p.name,
              quantity: qty,
              priority,
              read: false,

              createdAt:
                data.createdAt || null
            };
          });
        }).flat();
        alerts = alerts.filter(Boolean);
        if (selectedBranch && selectedBranch !== "all") {
  alerts = alerts.filter(a => a.branchId === selectedBranch);
}
        

        //  فلترة
        
        alerts = alerts.filter(p => p.priority !== null);
        const priorityOrder = {
          high: 1,
          medium: 2,
          low: 3
        };

        alerts.sort((a, b) => {
          return priorityOrder[a.priority] - priorityOrder[b.priority];
        });
        //  اخفاء اللي اتعمله Clear
        alerts = alerts.filter(n => !hiddenIds.includes(n.id));

        //  صوت عند زيادة جديدة فقط
        if (alerts.length > prevCount.current) {

        const now = Date.now();

        if (
          now - lastSoundTime.current
          > 3000
        ) {

          playSound();

          lastSoundTime.current = now;

        }

      }

        prevCount.current = alerts.length;
        if (
          Object.keys(productsRef.current).length === 0 ||
          Object.keys(branchesRef.current).length === 0
        ) {
          return;
        }
        if (!isMounted) return;
        setNotifications(

        alerts.map(alert => ({
          ...alert,

          read:
            readIds.includes(alert.id)
        }))

      );
      };

      processData();
    });

    return () => {
  isMounted = false;
  unsubscribe();
};
  }, [
  selectedBranch,
  hiddenIds,
  readIds,
  user?.role
]);

  // Transfer workflow notifications are user-scoped and written by Cloud Functions.
  useEffect(() => {
    if (!user?.uid) return undefined;

    const notificationsQuery = query(
      collection(db, "notifications"),
      where("userId", "==", user.uid)
    );

    const unsubscribe = onSnapshot(
      notificationsQuery,
      (snapshot) => {
        const items = snapshot.docs.map((document) => ({
          id: `system_${document.id}`,
          ...document.data(),
          kind: "transfer",
          priority: "high",
        }));
        items.sort((a, b) => {
          const aTime = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
          const bTime = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
          return bTime - aTime;
        });
        setSystemNotifications(items);
      },
      (error) => {
        console.error("Failed to load transfer notifications:", error);
      }
    );

    return unsubscribe;
  }, [user?.uid, setSystemNotifications]);

  const allNotifications = [
    ...notifications,
    ...systemNotifications.filter((notification) => !hiddenIds.includes(notification.id)),
  ]
    .map((notification) => ({
      ...notification,
      read: Boolean(notification.read) || readIds.includes(notification.id),
    }))
    .sort((a, b) => {
      const aTime = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
      const bTime = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
      return bTime - aTime;
    });

  //  قفل لما تدوس برا
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowNotif(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

return () =>
  document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  //  mark as read
  const markAsRead = (id) => {

  setReadIds(prev => {

    const updated = [
      ...new Set([...prev, id])
    ];

    localStorage.setItem(
      "readNotifications",
      JSON.stringify(updated)
    );

    return updated;

  });

  setNotifications(prev =>
    prev.map(n =>
      n.id === id
        ? { ...n, read: true }
        : n
    )
  );

  setSystemNotifications(prev =>
    prev.map(n =>
      n.id === id
        ? { ...n, read: true }
        : n
    )
  );

};

  //  Clear All (FIXED)
  const clearAll = () => {
  setHiddenIds(prev => [...new Set([...prev, ...allNotifications.map(n => n.id)])]);
  setNotifications([]);
  setSystemNotifications([]);
};

  return (
    <div style={{ position: "relative" }} ref={dropdownRef}>

      {/*  Bell */}
      <button
        type="button"
        aria-label={lang === "ar" ? "الإشعارات" : "Notifications"}
        aria-expanded={showNotif}
        aria-haspopup="menu"
        onClick={(e) => {
          e.stopPropagation();
          setShowNotif((prev) => !prev);
        }}
        style={{
          width: 38,
          height: 38,
          borderRadius: "var(--aps-radius-full)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          background: "var(--aps-surface)",
          border: "1px solid var(--aps-border)",
          color: "var(--aps-text-secondary)",
          transition: "background var(--aps-motion-normal), border-color var(--aps-motion-normal)",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = "var(--aps-surface-soft)";
          e.currentTarget.style.borderColor = "var(--aps-brand-200)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "var(--aps-surface)";
          e.currentTarget.style.borderColor = "var(--aps-border)";
        }}
      >
        <Bell size={18} strokeWidth={1.9} aria-hidden="true" />
      </button>

      {/*  Badge */}
      {allNotifications.filter(n => !n.read && n.priority === "high").length > 0 && (
        <span
          style={{
            position: "absolute",
            top: "-3px",
            insetInlineEnd: "-3px",
            minWidth: "18px",
            height: "18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "var(--aps-danger)",
            color: "var(--aps-surface)",
            fontSize: "10px",
            borderRadius: "50%",
            padding: "2px 6px",
            fontWeight: "600"
          }}
        >
          {allNotifications.filter(n => !n.read && n.priority === "high").length}
        </span>
      )}

      {/*  Dropdown */}
      {showNotif && (
        <div
          role="menu"
          style={{
  position: "absolute",
  insetInlineEnd: 0,
  top: "calc(100% + 10px)",
  background: "var(--aps-surface)",
  borderRadius: "var(--aps-radius-lg)",
  boxShadow: "var(--aps-shadow-lg)",
  width: "min(360px, calc(100vw - 24px))",
  maxHeight: "min(420px, calc(100vh - 100px))",
  overflowY: "auto",
  padding: "10px",
  border: "1px solid var(--aps-border)",
  zIndex: 99999,

  //  animation

  
}}
        >
          {/*  Clear */}
          {allNotifications.length > 0 && (
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginBottom: "8px"
              }}
            >
              <button
  type="button"
  onClick={clearAll}
  style={{
    width: "100%",
    padding: "6px",
    fontSize: "12px",
    borderRadius: "6px",
    border: "none",
    background: "var(--aps-surface-soft)",
    cursor: "pointer",
    marginBottom: "8px"
  }}
>
  <Trash2 size={14} style={{ marginInlineEnd: 6 }} />
  {lang === "ar" ? "مسح الكل" : "Clear all"}
</button>
            </div>
          )}

          {/*  Empty */}
          {allNotifications.length === 0 && (
            <div style={{ padding: "15px", textAlign: "center", color: "var(--aps-text-secondary)" }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 8, color: "var(--aps-text-muted)" }}>
                <BellOff size={22} strokeWidth={1.8} />
              </div>
              {lang === "ar" ? "لا توجد إشعارات" : "No notifications"}
            </div>
          )}

          {/*  List */}
          {allNotifications.map((n) => (
            <div
              key={n.id}
              onClick={() => {

              markAsRead(n.id);

              setShowNotif(false);

              navigate(
                n.kind === "transfer"
                  ? "/operations"
                  : `/inventory?product=${n.productId}`
              );

            }}
              style={{
                padding: "10px",
                borderBottom: "1px solid var(--aps-surface-soft)",
                borderRadius: "8px",
                marginBottom: "5px",
                background:
                  n.read
                    ? "var(--aps-surface)"
                    : n.priority === "high"
                    ? "var(--aps-surface-soft)"
                    : n.priority === "medium"
                    ? "var(--aps-brand-100)"
                    : "var(--aps-warning-soft)",
                cursor: "pointer"
              }}
              onMouseEnter={(e) => {
  e.currentTarget.style.opacity = "0.85";
}}
onMouseLeave={(e) => {
  e.currentTarget.style.opacity = "1";
}}
            >
              {n.kind === "transfer" ? (
                <>
                  <strong style={{ fontSize: "13px" }}>
                    {lang === "ar" ? n.titleAr : n.titleEn}
                  </strong>
                  <div style={{ fontSize: "12px", color: "var(--aps-brand-800)", marginTop: 4 }}>
                    {lang === "ar" ? n.messageAr : n.messageEn}
                  </div>
                </>
              ) : (
                <>
                  <strong style={{ fontSize: "13px" }}>
                    {n.name} ({branchesById[n.branchId]?.name || t("common.unknown")})
                  </strong>
                  <div
                    style={{
                      fontSize: "12px",
                      color:
                        n.priority === "high"
                          ? "var(--aps-danger)"
                          : n.priority === "medium"
                          ? "var(--aps-brand-700)"
                          : "var(--aps-brand-700)",
                    }}
                  >
                    {n.quantity === 0
                      ? t("common.outOfStock")
                      : `${t("common.lowStock")} (${Number(n.quantity || 0).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")})`}
                  </div>
                </>
              )}

              <div
                style={{
                  fontSize: "11px",
                  color: "var(--aps-brand-600)",
                  marginTop: "4px"
                }}
              >
                {timeAgo(n.createdAt, lang)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}