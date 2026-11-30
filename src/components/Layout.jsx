import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Outlet, Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Topbar from "./Topbar";
import { useAuth } from "../store/useAuth";
import { useApp } from "../store/useApp";
import { getEffectiveBranchId } from "../utils/branchAccess";
import { useTranslate } from "../useTranslate";
import { NAVIGATION_ITEMS } from "../constants/navigation";
import { hasPermission } from "../utils/permissions";

const getInitials = (name = "") =>
  String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "U";

export default function Layout() {
  const { t, lang } = useTranslate();
  const { user, logout, loading } = useAuth();
  const { selectedBranch, setSelectedBranch } = useApp();
  const location = useLocation();

  const [branches, setBranches] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth <= 1024 : false
  );

  const sidebarRef = useRef(null);
  const mobileMenuButtonRef = useRef(null);
  const mainContentRef = useRef(null);
  const mobileOpenRef = useRef(mobileOpen);
  const isMobileRef = useRef(isMobile);

  const isArabic = lang === "ar";

  // Move focus out of the drawer before making it inert/aria-hidden.
  const closeMobileNavigation = useCallback((focusTarget = "trigger") => {
    const target = focusTarget === "main"
      ? mainContentRef.current
      : mobileMenuButtonRef.current;

    target?.focus?.({ preventScroll: true });
    mobileOpenRef.current = false;
    setMobileOpen(false);
  }, []);

  const toggleMobileNavigation = useCallback(() => {
    if (mobileOpenRef.current) {
      closeMobileNavigation("trigger");
    } else {
      mobileOpenRef.current = true;
      setMobileOpen(true);
    }
  }, [closeMobileNavigation]);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 1024;
      isMobileRef.current = mobile;
      setIsMobile(mobile);
      if (!mobile) {
        mobileOpenRef.current = false;
        setMobileOpen(false);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (user?.status === "disabled") logout();
  }, [user?.status, logout]);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};

    // Load the Firestore-backed branch service after the authenticated shell mounts.
    import("../constants/branches")
      .then(({ subscribeBranches }) => {
        if (cancelled) return;

        const stop = subscribeBranches(
          user,
          (data) => {
            setBranches(
              data
                .filter((branch) => branch.isArchived !== true)
                .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
            );
          },
          (error) => {
            console.error("Layout: failed to load authorized branches", {
              uid: user?.uid,
              role: user?.role,
              error,
            });
          }
        );

        if (typeof stop === "function") unsubscribe = stop;
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Layout: failed to initialize branch subscription", error);
        }
      });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [user]);

  useLayoutEffect(() => {
    if (!user || user.role === "owner") return;

    const effectiveBranch = getEffectiveBranchId(user, selectedBranch);
    if (selectedBranch !== effectiveBranch) setSelectedBranch(effectiveBranch);
  }, [user, selectedBranch, setSelectedBranch]);

  useEffect(() => {
    // React Router uses the browser history popstate event for back/forward navigation.
    // Subscribe to that external event so the drawer closes without a state update
    // directly inside an effect body.
    const handleHistoryNavigation = () => {
      if (mobileOpenRef.current && isMobileRef.current) {
        closeMobileNavigation("main");
      }
    };

    window.addEventListener("popstate", handleHistoryNavigation);
    return () => window.removeEventListener("popstate", handleHistoryNavigation);
  }, [closeMobileNavigation]);

  useEffect(() => {
    if (!isMobile || !mobileOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Place keyboard focus inside the newly opened drawer.
    const firstFocusable = sidebarRef.current?.querySelector(
      'a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    firstFocusable?.focus?.({ preventScroll: true });

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMobileNavigation("trigger");
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = sidebarRef.current?.querySelectorAll(
        'a[href]:not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"]), select:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])'
      );
      const items = Array.from(focusable || []).filter((item) => item.offsetParent !== null);
      if (!items.length) {
        event.preventDefault();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !sidebarRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !sidebarRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobile, mobileOpen, closeMobileNavigation]);

  const navigationSections = useMemo(
    () =>
      NAVIGATION_ITEMS
        .map((section) => ({
          ...section,
          items: section.items.filter((item) => {
            if (item.ownerOnly && user?.role !== "owner") return false;
            if (!item.permission) return true;
            return hasPermission(user, item.permission);
          }),
        }))
        .filter((section) => section.items.length > 0),
    [user]
  );

  if (loading) {
    return (
      <div className="aps-app-loading" role="status" aria-live="polite">
        <span className="aps-loading-mark">APS</span>
        <span>{t("common.loading")}</span>
      </div>
    );
  }

  return (
    <div
      className={[
        "aps-app-shell",
        collapsed && !isMobile ? "is-collapsed" : "",
        mobileOpen && isMobile ? "mobile-nav-open" : "",
      ].filter(Boolean).join(" ")}
      dir={isArabic ? "rtl" : "ltr"}
    >
      {mobileOpen && isMobile && (
        <button
          type="button"
          className="aps-mobile-overlay"
          aria-label={isArabic ? "إغلاق القائمة" : "Close navigation"}
          onClick={() => closeMobileNavigation("trigger")}
        />
      )}

      <aside
        ref={sidebarRef}
        id="aps-main-navigation"
        className="aps-sidebar"
        aria-label={isArabic ? "القائمة الرئيسية" : "Main navigation"}
        role={isMobile && mobileOpen ? "dialog" : undefined}
        aria-modal={isMobile && mobileOpen ? "true" : undefined}
        aria-hidden={isMobile && !mobileOpen ? "true" : undefined}
        inert={isMobile && !mobileOpen}
      >
        <div className="aps-sidebar-brand">
          <div className="aps-sidebar-brand-main">
            <div className="aps-brand-mark" aria-hidden="true">APS</div>
            <div className="aps-brand-copy">
              <strong>A Perfume Story</strong>
              <span>{lang === "ar" ? "منظومة إدارة الفروع" : "Enterprise workspace"}</span>
            </div>
          </div>

          {isMobile && (
            <button
              type="button"
              className="aps-sidebar-mobile-close"
              onClick={() => closeMobileNavigation("trigger")}
              aria-label={isArabic ? "إغلاق القائمة" : "Close navigation"}
              title={isArabic ? "إغلاق القائمة" : "Close navigation"}
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}

          {!isMobile && (
            <button
              type="button"
              className="aps-sidebar-collapse"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={
                collapsed
                  ? (isArabic ? "توسيع القائمة" : "Expand navigation")
                  : (isArabic ? "طي القائمة" : "Collapse navigation")
              }
              title={
                collapsed
                  ? (isArabic ? "توسيع القائمة" : "Expand navigation")
                  : (isArabic ? "طي القائمة" : "Collapse navigation")
              }
            >
              {isArabic
                ? (collapsed ? <ChevronLeft size={18} /> : <ChevronRight size={18} />)
                : (collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />)}
            </button>
          )}
        </div>

        <nav className="aps-sidebar-nav">
          {navigationSections.map((section, sectionIndex) => (
            <div className="aps-sidebar-section" key={section.id || section.section || sectionIndex}>
              <div className="aps-sidebar-section-title">{t(section.section)}</div>

              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  location.pathname === item.path ||
                  (item.path !== "/dashboard" && location.pathname.startsWith(`${item.path}/`));

                return (
                  <Link
                    className={`aps-sidebar-link${isActive ? " active" : ""}`}
                    key={item.path}
                    to={item.path}
                    onClick={() => {
                      if (isMobile) closeMobileNavigation("main");
                    }}
                    aria-label={t(item.label)}
                    aria-current={isActive ? "page" : undefined}
                  >
                    {Icon && <Icon aria-hidden="true" />}
                    <span className="aps-sidebar-link-label">{t(item.label)}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="aps-sidebar-footer">
          <div className="aps-sidebar-user">
            <div className="aps-sidebar-avatar">{getInitials(user?.name)}</div>
            <div className="aps-sidebar-user-copy">
              <strong>{user?.name || t("common.user")}</strong>
              <span>{user?.email || ""}</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="aps-main" ref={mainContentRef} tabIndex={-1}>
        <div className="aps-main-inner">
          <Topbar
            openMobile={toggleMobileNavigation}
            mobileMenuButtonRef={mobileMenuButtonRef}
            mobileNavOpen={mobileOpen}
            branches={branches}
            selectedBranch={selectedBranch}
            setSelectedBranch={setSelectedBranch}
          />

          <AnimatePresence mode="wait">
            <motion.div
              className="aps-page-transition"
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
