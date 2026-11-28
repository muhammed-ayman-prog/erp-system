import {
  lazy,
  Suspense,
  useLayoutEffect,
} from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./store/useAuth";
import { useTranslate } from "./useTranslate";

import Login from "./pages/Login";
import SalesPage from "./features/sales/pages/SalesPage";;
import DailyClosing from "./pages/DailyClosing";
import Branches from "./pages/Branches";
import Users from "./pages/Users";
import Settings from "./pages/Settings";
import Operations from "./pages/Operations";
import Expenses from "./features/expenses";
import Waste from "./features/waste/Waste";
import Returns from "./pages/Returns";
import Layout from "./components/Layout";
import DailyClosingHistory
from "./pages/DailyClosingHistory";
import ProtectedRoute from "./routes/ProtectedRoute";
import {
  PERMISSIONS
} from "./constants/permissions";
import { Toaster } from "react-hot-toast";
import Splash from "./pages/Splash";
import Home from "./pages/Home";
import PurchaseHistory from "./features/purchases/history/PurchaseHistory";
const Dashboard = lazy(() =>
  import("./pages/Dashboard")
);

const Reports = lazy(() =>
  import("./pages/Reports")
);

const TargetsPage = lazy(() =>
  import("./features/targets/TargetsPage")
);

const Inventory = lazy(() =>
  import("./pages/Inventory")
);

const Customers = lazy(() =>
  import("./pages/Customers")
);

const CustomerProfile = lazy(() =>
  import("./pages/CustomerProfile")
);

const PurchasesV2 = lazy(() =>
  import("./features/purchases/PurchasesV2")
);

const Invoices = lazy(() =>
  import("./features/invoices/Invoices")
);

const Logs = lazy(() =>
  import("./pages/Logs")
);

const Pricing = lazy(() =>
  import("./pages/Pricing")
);
function AppLoading() {
  const { t } = useTranslate();

  return (
    <div className="aps-app-loading" role="status" aria-live="polite">
      <span className="aps-loading-mark">APS</span>
      <span>{t("common.loading")}</span>
    </div>
  );
}

function App() {
  const { user, loading } = useAuth();
  const { lang } = useTranslate();

  // Keep the document and portal-based UI (menus, dialogs, and toasts)
  // in sync with the selected application language.
  useLayoutEffect(() => {
    const direction = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.setAttribute("dir", direction);
    document.documentElement.setAttribute("lang", lang === "ar" ? "ar" : "en");
  }, [lang]);

  if (loading) return <AppLoading />;

  return (
    <>
      <Router
  future={{
    v7_relativeSplatPath: true,
    v7_startTransition: true,
  }}
>

        <Suspense fallback={<AppLoading />}>

          <Routes>

          {/*  Login */}
          <Route
            path="/login"
            element={!user ? <Login /> : <Navigate to="/home" />}
          />

          {/* Root Redirect */}
          <Route
            path="/"
            element={<Splash />}
          />

          {/*  Protected App */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>

              <Route
                path="/home"
                element={<Home />}
              />
              
              {/* Dashboard */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.REPORTS_VIEW, PERMISSIONS.SALES_VIEW]} />}>
                <Route path="/dashboard" element={<Dashboard />} />
              </Route>

              {/* Sales */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.SALES_VIEW]} />}>
                <Route path="/sales" element={<SalesPage />} />
              </Route>
              {/* Daily Closing */}
              <Route
                element={
                  <ProtectedRoute
                    permissions={[
                      PERMISSIONS.REPORTS_VIEW
                    ]}
                  />
                }
              >
                <Route
                  path="/daily-closing"
                  element={<DailyClosing />}
                />
                <Route
                  path="/daily-closing-history"
                  element={
                    <DailyClosingHistory />
                  }
                />
              </Route>
              {/* Expenses */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.EXPENSES_VIEW]} />}>
                <Route path="/expenses" element={<Expenses />} />
              </Route>

              {/* Waste */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.WASTE_VIEW]} />}>
                <Route path="/waste" element={<Waste />} />
              </Route>

              {/* Returns */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.RETURNS_VIEW]} />}>
                <Route path="/returns" element={<Returns />} />
              </Route>

              {/* Invoices */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.SALES_VIEW]} />}>
                <Route path="/invoices" element={<Invoices />} />
                <Route path="/invoices/:id" element={<Invoices />} />
              </Route>

              {/* Consolidated monthly reports include cross-branch financial data. */}
              <Route element={<ProtectedRoute ownerOnly />}>
                <Route path="/reports" element={<Reports />} />
              </Route>

              {/* Targets & Performance */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.TARGETS_VIEW]} />}>
                <Route path="/targets" element={<TargetsPage />} />
              </Route>

              {/* Inventory */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.INVENTORY_VIEW]} />}>
                <Route path="/inventory" element={<Inventory />} />
              </Route>

              {/* Purchases */}
              <Route
                element={
                  <ProtectedRoute
                    permissions={[PERMISSIONS.INVENTORY_VIEW]}
                  />
                }
              >
                <Route
                  path="/purchases"
                  element={<PurchasesV2 />}
                />
                <Route
                  path="/purchases-v2"
                  element={<Navigate to="/purchases" replace />}
                />
                <Route
                  path="/purchase-history"
                  element={<PurchaseHistory />}
                />
              </Route>
              {/* Customers */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.CUSTOMERS_VIEW]} />}>
                <Route path="/customers" element={<Customers />} />
                <Route path="/customers/:id" element={<CustomerProfile />} />
              </Route>

              {/* Branches */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.SETTINGS_VIEW]} />}>
                <Route path="/branches" element={<Branches />} />
              </Route>

              {/* Users */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.USERS_VIEW]} />}>
                <Route path="/users" element={<Users />} />
              </Route>

              {/* Settings */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.SETTINGS_VIEW]} />}>
                <Route path="/settings" element={<Settings />} />
              </Route>
              <Route
                element={
                  <ProtectedRoute
                    permissions={[
                      PERMISSIONS.LOGS_VIEW
                    ]}
                  />
                }
              >
              <Route path="/logs" element={<Logs />} />
            </Route>
              {/* Operations */}
              <Route
                element={
                  <ProtectedRoute
                    permissions={[
                      PERMISSIONS.OPERATIONS_VIEW
                    ]}
                  />
                }
              >
                <Route path="/operations" element={<Operations />} />
              </Route>
              {/* Pricing management is Owner-only. Other roles still read product prices through POS services. */}
              <Route element={<ProtectedRoute ownerOnly />}>
                <Route path="/pricing" element={<Pricing />} />
              </Route>

            </Route>
          </Route>
        <Route
          path="*"
          element={<Navigate to={user ? "/home" : "/login"} replace />}
        />
        </Routes>
        </Suspense>
      </Router>
      <Toaster
  position="bottom-center"
  containerStyle={{
    zIndex: 9999999,
    top: 20,
    right: 20
  }}
  toastOptions={{
    style: {
      zIndex: 9999999
    }
  }}
/>
    </>
  );
}

export default App;
