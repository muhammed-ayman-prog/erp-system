import {
  Navigate,
  Outlet,
  useLocation
} from "react-router-dom";

import { useAuth }
from "../store/useAuth";
import { useTranslate } from "../useTranslate";

import {
  hasPermission
}
from "../utils/permissions";

export default function ProtectedRoute({
  permissions = [],
  ownerOnly = false,
}) {

  const {
    user,
    loading
  } = useAuth();
  const { t } = useTranslate();

  const location =
    useLocation();

  // ⏳ loading
  if (loading) {

    return (
      <div>
        {t("common.loading")}
      </div>
    );
  }

  // ❌ not logged in
  if (!user) {

    return (
      <Navigate
        to="/login"
        state={{
          from: location
        }}
        replace
      />
    );
  }

  // Explicit Owner-only routes (for example, Pricing management).
  if (ownerOnly && user?.role !== "owner") {
    return <Navigate to="/home" replace />;
  }

  // Owner bypasses role permission lists.
  if (user?.role === "owner") {
    return <Outlet />;
  }

  // 🔐 permissions
  const hasAccess =

    permissions.length === 0 ||

    permissions.some((p) =>
      hasPermission(user, p)
    );

  // ❌ denied
  if (!hasAccess) {

    return (
      <Navigate to="/home" replace />
    );
  }

  return <Outlet />;
}