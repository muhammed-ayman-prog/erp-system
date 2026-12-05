import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";

import { db } from "../firebaseDb";
import { getBranchScopedCollection, getBranchesForUser } from "../constants/branches";
import { getEffectiveBranchId, ALL_ASSIGNED_BRANCHES } from "../utils/branchAccess";
import { useAuth } from "../store/useAuth";
import { useApp } from "../store/useApp";
import { PERMISSIONS } from "../constants/permissions";
import { hasPermission } from "../utils/permissions";

const EMPTY_DATA = {
  branches: [],
  sales: [],
  returns: [],
  exchanges: [],
  expenses: [],
  loans: [],
  bonuses: [],
  branchDailyTargets: [],
  purchases: [],
  stock: [],
  inventory: [],
  adjustments: [],
  transfers: [],
  dailyClosings: [],
  monthlyTargets: [],
  monthlyEmployeeTargets: [],
  products: [],
  errors: [],
};

function dedupeRows(snapshots) {
  const rows = new Map();
  snapshots.forEach((snapshot) => {
    snapshot.docs.forEach((document) => rows.set(document.id, { id: document.id, ...document.data() }));
  });
  return [...rows.values()];
}

async function getEmployeeScopedRows(collectionName, assignments) {
  const uniqueAssignments = [...new Map(
    (Array.isArray(assignments) ? assignments : [])
      .filter((entry) => entry?.branchId && entry?.employeeId)
      .map((entry) => [`${entry.branchId}::${entry.employeeId}`, entry])
  ).values()];
  if (!uniqueAssignments.length) return [];

  const snapshots = await Promise.all(uniqueAssignments.map((entry) => getDocs(query(
    collection(db, collectionName),
    where("branchId", "==", entry.branchId),
    where("employeeId", "==", entry.employeeId)
  ))));
  return dedupeRows(snapshots);
}

function getScopeBranches(branches, effectiveBranch, user) {
  if (user?.role === "sales") {
    const assignedBranchIds = new Set(
      (Array.isArray(user.employeeAssignments) ? user.employeeAssignments : [])
        .map((assignment) => assignment?.branchId)
        .filter(Boolean)
    );
    return branches.filter((branch) => assignedBranchIds.has(branch.id));
  }
  if (effectiveBranch === "all" || effectiveBranch === ALL_ASSIGNED_BRANCHES) {
    return branches;
  }
  return branches.filter((branch) => branch.id === effectiveBranch);
}

export default function useExecutiveDashboardData() {
  const { user } = useAuth();
  const { selectedBranch } = useApp();
  const effectiveBranch = getEffectiveBranchId(user, selectedBranch)
    || (user?.role === "sales"
      ? user.employeeAssignments?.find((assignment) => assignment?.branchId)?.branchId || ""
      : "");
  const branchIdsKey = JSON.stringify(user?.branchIds || []);
  const employeeScopeKey = JSON.stringify(user?.employeeIdsByBranch || user?.employeeAssignments || []);
  const scopeKey = `${user?.uid || ""}:${user?.role || ""}:${effectiveBranch}:${branchIdsKey}:${employeeScopeKey}`;

  const [refreshVersion, setRefreshVersion] = useState(0);
  const [loadState, setLoadState] = useState({
    key: "",
    data: EMPTY_DATA,
    refreshedAt: null,
    noAuthorizedBranch: false,
  });

  const requestKey = `${scopeKey}:${refreshVersion}`;

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!user || !effectiveBranch) return;

      const canViewSales = hasPermission(user, PERMISSIONS.SALES_VIEW);
      const canViewExpenses = hasPermission(user, PERMISSIONS.EXPENSES_VIEW);
      const canViewInventory = hasPermission(user, PERMISSIONS.INVENTORY_VIEW);
      const canViewPurchases = hasPermission(user, PERMISSIONS.PURCHASES_VIEW);
      const canViewWaste = hasPermission(user, PERMISSIONS.WASTE_VIEW);
      const canViewStockMovements = canViewInventory || canViewWaste;
      const canViewTargets = hasPermission(user, PERMISSIONS.TARGETS_VIEW);
      const canViewClosings = ["owner", "supervisor", "branch_manager"].includes(user.role);

      // Load only collections the signed-in role is allowed to use on this page.
      // A salesperson reads only sales, returns and target rows tied to their exact
      // branch/employee assignments, matching the Targets page's established scope.
      const scopedCollectionNames = [
        ...(canViewSales ? ["sales", "returns", "exchanges"] : []),
        ...(canViewExpenses ? ["expenses", "loans", "bonuses", "branchDailyTargets"] : []),
        ...(canViewPurchases ? ["purchases"] : []),
        ...(canViewInventory ? ["inventory"] : []),
        ...(canViewInventory && user.role === "owner" ? ["adjustments"] : []),
        ...(canViewStockMovements ? ["stock"] : []),
        ...(canViewTargets && user.role !== "sales" ? ["monthlyTargets", "monthlyEmployeeTargets"] : []),
        ...(canViewClosings ? ["dailyClosings"] : []),
      ];

      const results = await Promise.all([
        (async () => {
          try {
            const branches = await getBranchesForUser(user);
            return {
              key: "branches",
              value: getScopeBranches(branches, effectiveBranch, user),
            };
          } catch (error) {
            return { key: "branches", value: [], error };
          }
        })(),
        ...scopedCollectionNames.map(async (name) => {
          try {
            const value = user.role === "sales" && ["sales", "returns", "exchanges"].includes(name)
              ? await getEmployeeScopedRows(name, user.employeeAssignments)
              : await getBranchScopedCollection({
                  collectionRef: collection(db, name),
                  user,
                  selectedBranch: effectiveBranch,
                });
            return { key: name, value };
          } catch (error) {
            return { key: name, value: [], error };
          }
        }),
        ...(canViewInventory && user.role === "owner" ? [
          (async () => {
            try {
              const allScope = effectiveBranch === "all" || effectiveBranch === ALL_ASSIGNED_BRANCHES;
              const transferCollection = collection(db, "transfers");
              if (allScope) {
                const snapshot = await getDocs(transferCollection);
                return { key: "transfers", value: snapshot.docs.map((document) => ({ id: document.id, ...document.data() })) };
              }
              const snapshots = await Promise.all([
                getDocs(query(transferCollection, where("fromBranch", "==", effectiveBranch))),
                getDocs(query(transferCollection, where("toBranch", "==", effectiveBranch))),
              ]);
              return { key: "transfers", value: dedupeRows(snapshots) };
            } catch (error) {
              return { key: "transfers", value: [], error };
            }
          })(),
        ] : []),
        ...(canViewTargets && user.role === "sales" ? [
          (async () => {
            try {
              const value = await getEmployeeScopedRows("monthlyEmployeeTargets", user.employeeAssignments);
              return { key: "monthlyEmployeeTargets", value };
            } catch (error) {
              return { key: "monthlyEmployeeTargets", value: [], error };
            }
          })(),
        ] : []),
        ...(canViewInventory || canViewWaste ? [
          (async () => {
            try {
              const snapshot = await getDocs(collection(db, "products"));
              return {
                key: "products",
                value: snapshot.docs.map((document) => ({ id: document.id, ...document.data() })),
              };
            } catch (error) {
              return { key: "products", value: [], error };
            }
          })(),
        ] : []),
      ]);

      if (!active) return;

      const nextData = { ...EMPTY_DATA };
      const errors = [];
      results.forEach(({ key, value, error }) => {
        nextData[key] = Array.isArray(value) ? value : [];
        if (error) {
          errors.push({ source: key, message: error?.message || "Read failed" });
          console.error(`Executive Dashboard: failed to load ${key}`, error);
        }
      });
      nextData.errors = errors;

      setLoadState({
        key: requestKey,
        data: nextData,
        refreshedAt: new Date(),
        noAuthorizedBranch: nextData.branches.length === 0
          && user.role !== "owner"
          && !(user.role === "sales" && (user.employeeAssignments || []).some((assignment) => assignment?.branchId && assignment?.employeeId))
          && !errors.some((item) => item.source === "branches"),
      });
    };

    void load();
    return () => {
      active = false;
    };
  }, [requestKey, effectiveBranch, user]);

  const isCurrentScope = loadState.key === requestKey;

  return {
    data: isCurrentScope ? loadState.data : EMPTY_DATA,
    loading: !isCurrentScope,
    noAuthorizedBranch: Boolean(user && user.role !== "owner" && !effectiveBranch
      && !(user.role === "sales" && (user.employeeAssignments || []).some((assignment) => assignment?.branchId && assignment?.employeeId)))
      || (isCurrentScope && loadState.noAuthorizedBranch),
    errors: isCurrentScope ? loadState.data.errors : [],
    refreshedAt: isCurrentScope ? loadState.refreshedAt : null,
    effectiveBranch,
    refresh: () => setRefreshVersion((value) => value + 1),
  };
}
