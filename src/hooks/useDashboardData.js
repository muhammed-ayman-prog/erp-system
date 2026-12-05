import { isInvoiceCancellationRecord, isCancelledInvoice } from "../utils/invoiceCancellation";
import { getRecordBusinessDate } from "../utils/businessDay";
import { getReturnAmount } from "../utils/returnAmount.js";
import {
  useLayoutEffect,
  useState
} from "react";

import {
  collection,
  getDocs
} from "firebase/firestore";

import { db } from "../firebaseDb";
import calculateTopProducts from
"../utils/dashboard/calculateTopProducts";

import calculateTopOils from
"../utils/dashboard/calculateTopOils";



import calculateCriticalStock from
"../utils/dashboard/calculateCriticalStock";

import calculateDeadStock from
"../utils/calculateDeadStock";
import calculateFastMoving from
"../utils/calculateFastMoving";
import {
  getBranchNames,
  getBranchScopedCollection,
  subscribeBranchScopedCollection,
} from "../constants/branches";
import { getEffectiveBranchId, ALL_ASSIGNED_BRANCHES } from "../utils/branchAccess";
import { useAuth } from "../store/useAuth";
import { useApp } from "../store/useApp";

const createEmptyDashboardData = () => ({
  totalSales: 0,
  invoices: 0,
  salesPerDay: [],
  salesByBranch: [],
  bestBranch: null,
  worstBranch: null,
  bestPercent: 0,
  topProducts: [],
  topOils: [],
  profitableOils: [],
  criticalStock: [],
  alerts: { low: 0, out: 0 },
});

export default function useDashboardData(range) {
const { user } = useAuth();
const { selectedBranch } = useApp();
const effectiveBranch = getEffectiveBranchId(user, selectedBranch);
  const [activity, setActivity] =
    useState([]);

  const [data, setData] = useState(createEmptyDashboardData);
    const [deadStock, setDeadStock] =
  useState([]);
  const [fastMoving, setFastMoving] =
  useState([]);
  const [loading, setLoading] =
  useState(true);
  const [noAuthorizedBranch, setNoAuthorizedBranch] = useState(false);

  useLayoutEffect(() => {
    let active = true;
    let unsubscribe = null;
    const loadingTimers = new Set();

    const stopListener = () => {
      if (!unsubscribe) return;
      const stop = unsubscribe;
      unsubscribe = null;
      stop();
    };

    const clearDashboard = () => {
      setData(createEmptyDashboardData());
      setActivity([]);
      setDeadStock([]);
      setFastMoving([]);
    };

    const handleSnapshot = async (snapshot, dynamicBranchNames) => {
      if (!active) return;

      try {
        const salesDocs = snapshot.docs;
        const activeSalesDocs = salesDocs.filter((document) => !isCancelledInvoice(document.data()));
        const returnsRows = await getBranchScopedCollection({
          collectionRef: collection(db, "returns"), user, selectedBranch: effectiveBranch,
        });
        if (!active) return;

        const inventoryRows = await getBranchScopedCollection({
          collectionRef: collection(db, "inventory"), user, selectedBranch: effectiveBranch,
        });
        if (!active) return;

        const productsSnapshot = await getDocs(collection(db, "products"));
        if (!active) return;

        let invoices = 0;
        const salesActivity = salesDocs.map((document) => {
          const sale = document.data();
          const cancelled = isCancelledInvoice(sale);
          return {
            type: cancelled ? "invoiceCancelled" : "sale",
            amount: cancelled ? -Math.abs(Number(sale.total || 0)) : Number(sale.total || 0),
            branch:
              sale.branchName &&
              sale.branchName !== "Unknown" &&
              sale.branchName.length > 5
                ? sale.branchName
                : dynamicBranchNames[sale.branchId]?.name || "Unknown",
            date: cancelled ? (sale.cancelledAt || sale.createdAt || null) : (sale.createdAt || null),
          };
        });
        const returnsActivity = returnsRows
          .filter((item) => item?.status !== "reversed" && item?.isReversed !== true)
          .filter((item) => !isInvoiceCancellationRecord(item))
          .map((item) => ({
            type: item.returnType === "partial" ? "partialReturn" : "return",
            amount: getReturnAmount(item),
            branch:
              item.branchName &&
              item.branchName !== "Unknown" &&
              item.branchName.length > 5
                ? item.branchName
                : dynamicBranchNames[item.branchId]?.name || "Unknown",
            date: item.createdAt || null,
          }));
        const latestActivity = [...salesActivity, ...returnsActivity]
          .sort(
            (a, b) =>
              (b.date?.seconds || 0) - (a.date?.seconds || 0)
          )
          .slice(0, 15);

        if (!active) return;
        setActivity(latestActivity);

        let totalSales = 0;
        const dailyMap = {};
        const branchMap = {};

        activeSalesDocs.forEach((document) => {
          const sale = document.data();
          const day = getRecordBusinessDate(sale, ["saleDate", "createdAt"]);
          if (!day) return;

          if (range.from && day < range.from) return;
          if (range.to && day > range.to) return;

          const total = sale.total || 0;
          totalSales += total;
          invoices++;
          dailyMap[day] = (dailyMap[day] || 0) + total;

          const branch =
            sale.branchName &&
            sale.branchName !== "Unknown" &&
            sale.branchName.length > 5
              ? sale.branchName
              : dynamicBranchNames[sale.branchId]?.name || "Unknown";
          branchMap[branch] = (branchMap[branch] || 0) + total;
        });

        const salesPerDay = Object.entries(dailyMap)
          .map(([date, total]) => ({ date, total }))
          .sort((a, b) => new Date(a.date) - new Date(b.date));
        const salesByBranch = Object.entries(branchMap)
          .map(([name, total]) => ({ name, total }));
        const sortedBranches = [...salesByBranch].sort(
          (a, b) => b.total - a.total
        );
        const best = sortedBranches[0] || null;
        let bestPercent = 0;

        if (best && totalSales > 0) {
          bestPercent = (best.total / totalSales) * 100;
        }

        const topProducts = calculateTopProducts(activeSalesDocs, range);
        const topOils = calculateTopOils(activeSalesDocs, range);
        salesByBranch.sort((a, b) => b.total - a.total);

        const { criticalStock, low, out } = await calculateCriticalStock(
          db,
          user,
          effectiveBranch
        );
        if (!active) return;

        const deadStockData = calculateDeadStock(
          activeSalesDocs,
          inventoryRows.map((row) => ({ id: row.id, data: () => row })),
          productsSnapshot.docs,
          user.role === "owner" && effectiveBranch === "all"
            ? null
            : effectiveBranch === ALL_ASSIGNED_BRANCHES ? null : effectiveBranch
        );
        const fastMovingData = calculateFastMoving(activeSalesDocs);

        if (!active) return;
        setDeadStock(deadStockData);
        setFastMoving(fastMovingData);
        setData({
          totalSales,
          invoices,
          salesPerDay,
          salesByBranch,
          bestBranch: best,
          worstBranch:
            sortedBranches.length > 1
              ? sortedBranches[sortedBranches.length - 1]
              : null,
          alerts: { low, out },
          bestPercent,
          topProducts,
          topOils,
          criticalStock,
        });

        const timer = setTimeout(() => {
          loadingTimers.delete(timer);
          if (active) setLoading(false);
        }, 250);
        loadingTimers.add(timer);
      } catch (error) {
        console.error("Dashboard Snapshot Error:", error);
        if (active) {
          clearDashboard();
          setLoading(false);
        }
      }
    };

    const init = async () => {
      clearDashboard();
      setLoading(true);
      setNoAuthorizedBranch(false);

      if (!user) {
        if (active) {
          clearDashboard();
          setNoAuthorizedBranch(false);
          setLoading(false);
        }
        return;
      }

      if (!effectiveBranch) {
        if (active) {
          clearDashboard();
          setNoAuthorizedBranch(user.role !== "owner");
          setLoading(false);
        }
        return;
      }

      try {
        const dynamicBranchNames = await getBranchNames(user);
        if (!active) return;

        const nextUnsubscribe = subscribeBranchScopedCollection({
          collectionRef: collection(db, "sales"),
          user,
          selectedBranch: effectiveBranch,
          onData: (rows) => {
            const snapshot = { docs: rows.map((row) => ({ id: row.id, data: () => row })) };
            void handleSnapshot(snapshot, dynamicBranchNames);
          },
          onError: (error) => {
            console.error("Dashboard Snapshot Error:", error);
            if (active) {
              clearDashboard();
              setLoading(false);
            }
          },
        });

        if (!active) {
          nextUnsubscribe();
          return;
        }
        unsubscribe = nextUnsubscribe;
      } catch (error) {
        console.error("Dashboard Init Error:", error);
        if (active) {
          clearDashboard();
          setLoading(false);
        }
      }
    };

    void init();

    return () => {
      active = false;
      stopListener();
      loadingTimers.forEach((timer) => clearTimeout(timer));
      loadingTimers.clear();
    };
  }, [range, effectiveBranch, user]);


 return {
  data,
  activity,
  deadStock,
  fastMoving,
  loading,
  noAuthorizedBranch,
};

}
