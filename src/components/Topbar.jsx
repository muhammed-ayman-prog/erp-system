import AsyncActionButton from "./ui/AsyncActionButton";
import Notifications from "./Notifications";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Check,
  ChevronDown,
  Globe2,
  LogOut,
  Menu,
  X,
  Settings,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../store/useAuth";
import { useApp } from "../store/useApp";
import { useTranslate } from "../useTranslate";
import {
  ALL_ASSIGNED_BRANCHES,
  getAuthorizedBranchIds,
  getEffectiveBranchId,
} from "../utils/branchAccess";
import { NAVIGATION_ITEMS } from "../constants/navigation";

const getInitials = (name = "") =>
  String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "U";

export default function Topbar({
  openMobile,
  mobileNavOpen = false,
  mobileMenuButtonRef = null,
  branches = [],
  selectedBranch,
  setSelectedBranch,
}) {
  const { t, lang } = useTranslate();
  const { setLang } = useApp();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth <= 600 : false
  );
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);

  const userMenuRef = useRef(null);
  const languageMenuRef = useRef(null);
  const isArabic = lang === "ar";

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 600);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
      if (languageMenuRef.current && !languageMenuRef.current.contains(event.target)) {
        setShowLanguageMenu(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, []);

  const isOwner = user?.role === "owner";
  const isSupervisor = user?.role === "supervisor";
  const authorizedBranchIds = getAuthorizedBranchIds(user);

  const accessibleBranches = isOwner
    ? branches
    : branches.filter((branch) => authorizedBranchIds.includes(branch.id));

  const displayedBranch = isOwner
    ? selectedBranch === ALL_ASSIGNED_BRANCHES
      ? "all"
      : selectedBranch || "all"
    : getEffectiveBranchId(user, selectedBranch);

  const branchLabels = useMemo(() => ({
    "Abbas Akkad 1": t("branchNames.abbasAkkad1"),
    "Abbas Akkad 2": t("branchNames.abbasAkkad2"),
    "Abbas Akkad 3": t("branchNames.abbasAkkad3"),
    "City Stars": t("branchNames.cityStars"),
    "City Stars 2": t("branchNames.cityStars2"),
    "El Obour": t("branchNames.elObour"),
    "El Rehab": t("branchNames.elRehab"),
    "Madinty": t("branchNames.madinty"),
  }), [t]);

  const pageLabel = useMemo(() => {
    for (const section of NAVIGATION_ITEMS) {
      const match = section.items.find((item) =>
        location.pathname === item.path ||
        (item.path !== "/dashboard" && location.pathname.startsWith(`${item.path}/`))
      );
      if (match) return t(match.label);
    }
    return isArabic ? "مساحة العمل" : "Workspace";
  }, [location.pathname, t, isArabic]);

  const handleBranchChange = (branchId) => {
    if (isOwner) {
      if (branchId === "all" || branches.some((branch) => branch.id === branchId)) {
        setSelectedBranch(branchId);
      }
      return;
    }

    if (isSupervisor && branchId === ALL_ASSIGNED_BRANCHES) {
      if (authorizedBranchIds.length > 0) setSelectedBranch(branchId);
      return;
    }

    if (authorizedBranchIds.includes(branchId)) setSelectedBranch(branchId);
  };

  useEffect(() => {
    if (isOwner && selectedBranch === ALL_ASSIGNED_BRANCHES) {
      setSelectedBranch("all");
    }
  }, [isOwner, selectedBranch, setSelectedBranch]);

  const handleLogout = async () => {
    setShowUserMenu(false);
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="aps-topbar" dir={isArabic ? "rtl" : "ltr"}>
      <div className="aps-topbar-start">
        <button
          ref={mobileMenuButtonRef}
          type="button"
          className="aps-topbar-menu-button"
          onClick={openMobile}
          aria-label={mobileNavOpen
            ? (isArabic ? "إغلاق القائمة الرئيسية" : "Close main navigation")
            : (isArabic ? "فتح القائمة الرئيسية" : "Open main navigation")}
          aria-expanded={mobileNavOpen}
          aria-controls="aps-main-navigation"
        >
          {mobileNavOpen ? <X size={19} /> : <Menu size={19} />}
        </button>

        <div className="aps-topbar-context">
          <strong>{pageLabel}</strong>
          <span>{isArabic ? "نظام إدارة A Perfume Story" : "A Perfume Story management workspace"}</span>
        </div>
      </div>

      <div className="aps-topbar-end">
        <label className="aps-branch-select-wrap">
          <Building2 size={16} aria-hidden="true" />
          <select
            value={displayedBranch}
            onChange={(event) => handleBranchChange(event.target.value)}
            disabled={isSupervisor
              ? authorizedBranchIds.length === 0
              : accessibleBranches.length <= 1}
            aria-label={isArabic ? "الفرع الحالي" : "Current branch"}
          >
            {isOwner && <option value="all">{t("topbar.allBranches")}</option>}
            {isSupervisor && authorizedBranchIds.length > 0 && (
              <option value={ALL_ASSIGNED_BRANCHES}>{t("topbar.allAssignedBranches")}</option>
            )}
            {accessibleBranches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branchLabels[branch.name] || branch.name}
              </option>
            ))}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </label>

        <div className="aps-topbar-notifications">
          <Notifications />
        </div>

        <div className="aps-topbar-popover-wrap aps-topbar-language" ref={languageMenuRef}>
          <button
            type="button"
            className="aps-topbar-pill"
            aria-label={isArabic ? "تغيير اللغة" : "Change language"}
            title={isArabic ? "تغيير اللغة" : "Change language"}
            onClick={() => {
              setShowLanguageMenu((value) => !value);
              setShowUserMenu(false);
            }}
            aria-expanded={showLanguageMenu}
            aria-haspopup="menu"
          >
            <Globe2 size={16} />
            <span>{lang === "ar" ? "عربي" : "EN"}</span>
            <ChevronDown size={13} />
          </button>

          {showLanguageMenu && (
            <div className="aps-popover" role="menu">
              {[
                { value: "ar", label: t("topbar.arabic") },
                { value: "en", label: t("topbar.english") },
              ].map((option) => (
                <button
                  type="button"
                  role="menuitem"
                  className="aps-popover-item"
                  key={option.value}
                  onClick={() => {
                    setLang(option.value);
                    setShowLanguageMenu(false);
                  }}
                >
                  <span>{option.label}</span>
                  {lang === option.value && <Check size={15} />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="aps-topbar-popover-wrap aps-topbar-user" ref={userMenuRef}>
          <button
            type="button"
            className="aps-user-button"
            aria-label={isArabic ? "قائمة المستخدم" : "User menu"}
            title={isArabic ? "قائمة المستخدم" : "User menu"}
            onClick={() => {
              setShowUserMenu((value) => !value);
              setShowLanguageMenu(false);
            }}
            aria-expanded={showUserMenu}
            aria-haspopup="menu"
          >
            <span className="aps-user-avatar">{getInitials(user?.name)}</span>
            {!isMobile && (
              <span className="aps-user-copy">
                <strong>{user?.name?.split(" ")[0] || t("common.user")}</strong>
                <span>{user?.email || ""}</span>
              </span>
            )}
            <ChevronDown size={14} />
          </button>

          {showUserMenu && (
            <div className="aps-popover" role="menu">
              <button
                type="button"
                className="aps-popover-item"
                role="menuitem"
                onClick={() => {
                  setShowUserMenu(false);
                  navigate("/settings");
                }}
              >
                <Settings size={16} />
                <span>{t("topbar.settings")}</span>
              </button>
              <AsyncActionButton
                type="button"
                className="aps-popover-item danger"
                role="menuitem"
                onClick={handleLogout}
              >
                <LogOut size={16} />
                <span>{t("topbar.logout")}</span>
              </AsyncActionButton>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
