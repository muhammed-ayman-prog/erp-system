import { lazy, Suspense, useLayoutEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useAuth } from "./store/useAuth";
import { useTranslate } from "./useTranslate";
import ProtectedRoute from "./routes/ProtectedRoute";
import { PERMISSIONS } from "./constants/permissions";

// Route-level code splitting keeps feature pages out of the initial application bundle.
const Layout = lazy(() => import("./components/Layout"));
const Login = lazy(() => import("./pages/Login"));
const Splash = lazy(() => import("./pages/Splash"));
const Home = lazy(() => import("./pages/Home"));
const SalesPage = lazy(() => import("./features/sales/pages/SalesPage"));
const DailyClosing = lazy(() => import("./pages/DailyClosing"));
const DailyClosingHistory = lazy(() => import("./pages/DailyClosingHistory"));
const Branches = lazy(() => import("./pages/Branches"));
const Users = lazy(() => import("./pages/Users"));
const Settings = lazy(() => import("./pages/Settings"));
const Operations = lazy(() => import("./pages/Operations"));
const Expenses = lazy(() => import("./features/expenses"));
const Waste = lazy(() => import("./features/waste/Waste"));
const Returns = lazy(() => import("./pages/Returns"));
const PurchaseHistory = lazy(() => import("./features/purchases/history/PurchaseHistory"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Reports = lazy(() => import("./pages/Reports"));
const TargetsPage = lazy(() => import("./features/targets/TargetsPage"));
const Inventory = lazy(() => import("./pages/Inventory"));
const Customers = lazy(() => import("./pages/Customers"));
const CustomerProfile = lazy(() => import("./pages/CustomerProfile"));
const PurchasesV2 = lazy(() => import("./features/purchases/PurchasesV2"));
const Invoices = lazy(() => import("./features/invoices/Invoices"));
const Logs = lazy(() => import("./pages/Logs"));
const Pricing = lazy(() => import("./pages/Pricing"));
const TreasuryPage = lazy(() => import("./features/treasury/TreasuryPage"));
const RequiredPasswordChange = lazy(() => import("./pages/RequiredPasswordChange"));
const RequiredEmailChange = lazy(() => import("./pages/RequiredEmailChange"));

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

  if (user?.passwordChangeRequired) {
    return (
      <Suspense fallback={<AppLoading />}>
        <RequiredPasswordChange />
      </Suspense>
    );
  }

  if (user?.pendingEmail) {
    return (
      <Suspense fallback={<AppLoading />}>
        <RequiredEmailChange />
      </Suspense>
    );
  }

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
              <Route element={<ProtectedRoute ownerOnly />}>
                <Route path="/dashboard" element={<Dashboard />} />
              </Route>

              {/* Sales */}
              <Route element={<ProtectedRoute permissions={[PERMISSIONS.SALES_VIEW]} />}>
                <Route path="/sales" element={<SalesPage />} />
              </Route>
              {/* Branch treasury is restricted to the Owner role only. */}
              <Route element={<ProtectedRoute ownerOnly />}>
                <Route path="/treasury" element={<TreasuryPage />} />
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
              <Route element={<ProtectedRoute ownerOnly />}>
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

              {/* Settings are available to every authenticated role. Sensitive
                  system-management controls remain restricted inside Settings.jsx. */}
              <Route path="/settings" element={<Settings />} />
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
