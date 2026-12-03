import {
  formatMoney,
  sortItems,
  calculateCategoryTotals,
  getTopCategory,
  getEmployeeNames,
} from "./utils/expenseHelpers";
import {
  useState,
  useMemo,
  useEffect
} from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { functions } from "../../firebaseFunctions";
import { db } from "../../firebaseDb";
import { useAuth } from "../../store/useAuth";
import { useApp } from "../../store/useApp";
import { theme } from "../../theme";
import { useTranslate } from "../../useTranslate";
import ExpenseHeader from "./components/ExpenseHeader";
import ExpenseTabs from "./components/ExpenseTabs";
import ExpenseToolbar from "./components/ExpenseToolbar";
import EditExpenseDialog from "./dialogs/EditExpenseDialog";
import EditLoanDialog from "./dialogs/EditLoanDialog";
import EditBonusDialog from "./dialogs/EditBonusDialog";
import EditBranchDailyTargetDialog from "./dialogs/EditBranchDailyTargetDialog";
import ExpensesSection from "./sections/ExpensesSection";
import LoansSection from "./sections/LoansSection";
import BonusesSection from "./sections/BonusesSection";
import { isActiveFinancialRecord } from "./utils/recordStatus.mjs";
import useExpenses from "./hooks/useExpenses";
import useLoans from "./hooks/useLoans";
import useBonuses from "./hooks/useBonuses";
import toast from "../../utils/localizedToast";
import { getRecordBusinessDate, getBusinessDateKey, normalizeBusinessDateKey } from "../../utils/businessDay";
import AppFilterChips from "../../components/ui/AppFilterChips";
import { getTodayRange } from "../../utils/dateFilter";
import { getEffectiveBranchId, ALL_ASSIGNED_BRANCHES } from "../../utils/branchAccess";
import { getBranchesForUser } from "../../constants/branches";
import { normalizeRole } from "../../utils/permissions";
import { getCancellationDetails } from "./utils/recordStatus.mjs";
const isBusinessDateInRange = (record, fromDate, toDate) => {
  if (!fromDate && !toDate) return true;
  const dateKey = getRecordBusinessDate(record, ["createdAt"]);
  return Boolean(dateKey && (!fromDate || dateKey >= fromDate) && (!toDate || dateKey <= toDate));
};
export default function Expenses() {
  const { t, lang } = useTranslate();
  const { user } = useAuth();
  const { selectedBranch } = useApp();
  const canViewLoansAndBonuses = ["owner", "supervisor", "branch_manager"].includes(normalizeRole(user?.role));
  const [operationBranchSelection, setOperationBranchSelection] = useState({
    scopeKey: "",
    branchId: "",
  });
  const operationScopeKey = [
    user?.uid || "",
    user?.role || "",
    Array.isArray(user?.branchIds) ? [...user.branchIds].sort().join(",") : "",
    getEffectiveBranchId(user, selectedBranch) || "",
  ].join("::");
  const operationBranchId = operationBranchSelection.scopeKey === operationScopeKey
    ? operationBranchSelection.branchId
    : "";
  const setOperationBranchId = (branchId) => {
    setOperationBranchSelection({ scopeKey: operationScopeKey, branchId });
  };
  const authorizedBranchesScopeKey = [
    user?.uid || "",
    user?.role || "",
    Array.isArray(user?.branchIds) ? [...user.branchIds].sort().join(",") : "",
  ].join("::");
  const [authorizedBranchesState, setAuthorizedBranchesState] = useState({
    scopeKey: "",
    branches: [],
  });
  const authorizedBranches = user && authorizedBranchesState.scopeKey === authorizedBranchesScopeKey
    ? authorizedBranchesState.branches
    : [];



  const [tab, setTab] = useState("expenses");
  useEffect(() => {
    if (!canViewLoansAndBonuses && tab !== "expenses") setTab("expenses");
  }, [canViewLoansAndBonuses, tab]);
const todayRange = getTodayRange();

const [fromDate, setFromDate] =
  useState(todayRange.fromDate);

const [toDate, setToDate] =
  useState(todayRange.toDate);
  const branchToUse = getEffectiveBranchId(user, selectedBranch);
  const writeBranchId = branchToUse === ALL_ASSIGNED_BRANCHES
    ? operationBranchId
    : branchToUse;
  const closingScopeKey = `${user?.uid || ""}::${branchToUse || ""}`;
  const [closingState, setClosingState] = useState({ scopeKey: "", queryKey: "", loaded: false, closedKeys: [] });


useEffect(() => {
  if (!user) return undefined;

  let active = true;

  getBranchesForUser(user)
    .then((branches) => {
      if (active) {
        setAuthorizedBranchesState({
          scopeKey: authorizedBranchesScopeKey,
          branches,
        });
      }
    })
    .catch((error) => {
      console.error("Failed to load authorized branches", error);
      if (active) {
        setAuthorizedBranchesState({
          scopeKey: authorizedBranchesScopeKey,
          branches: [],
        });
      }
    });

  return () => {
    active = false;
  };
}, [user, authorizedBranchesScopeKey]);

 const expensesHook = useExpenses({
  branchId: branchToUse,
  writeBranchId,
  role: user?.role,
  user,
  t,
});

const loansHook = useLoans({
  branchId: canViewLoansAndBonuses ? branchToUse : "",
  role: user?.role,
  user,
  writeBranchId: canViewLoansAndBonuses ? writeBranchId : "",
  t,
});
const {
  expenses,
  businessDate,
  setBusinessDate,
  amount,
  setAmount,
  note,
  setNote,
  category,
  setCategory,
  customCategory,
  setCustomCategory,
  editingExpense,
  setEditingExpense,
  editAmount,
  setEditAmount,
  editNote,
  setEditNote,
  editBusinessDate,
  setEditBusinessDate,
  editCategory,
  setEditCategory,
  isAddingExpense,
  isUpdatingExpense,
  handleAddExpense,
  handleUpdateExpense,
  handleDeleteExpense,
  deletingExpenseId,
  expenseCategories,
  filterCategories,
} = expensesHook;
const bonusesHook = useBonuses({
  branchId: canViewLoansAndBonuses ? branchToUse : "",
  role: user?.role,
  user,
  writeBranchId: canViewLoansAndBonuses ? writeBranchId : "",
  t,
});
const {
  loans,
  branchEmployees,

  selectedLoanEmployee,
  setSelectedLoanEmployee,

  loanAmount,
  setLoanAmount,

  loanNote,
  setLoanNote,

  businessDate: loanBusinessDate,
  setBusinessDate: setLoanBusinessDate,

  editingLoan,
  setEditingLoan,

  editEmployeeData,
  setEditEmployeeData,

  editAmount: loanEditAmount,
  setEditAmount: setLoanEditAmount,

  editNote: loanEditNote,
  setEditNote: setLoanEditNote,

  editBusinessDate: loanEditBusinessDate,
  setEditBusinessDate: setLoanEditBusinessDate,

  isAddingLoan,
  isUpdatingLoan,

  handleAddLoan,
  handleUpdateLoan,
  handleDeleteLoan,
  deletingLoanId,

} = loansHook;

const {
  bonuses,
  branchDailyTargets,
  selectedBonusEmployee,
  setSelectedBonusEmployee,

  bonusAmount,
  setBonusAmount,

  bonusNote,
  setBonusNote,

  businessDate: bonusBusinessDate,
  setBusinessDate: setBonusBusinessDate,

  editingBonus,
  setEditingBonus,

  editEmployeeData: bonusEditEmployee,
  setEditEmployeeData: setBonusEditEmployee,

  editAmount: bonusEditAmount,
  setEditAmount: setBonusEditAmount,

  editNote: bonusEditNote,
  setEditNote: setBonusEditNote,

  editBusinessDate: bonusEditBusinessDate,
  setEditBusinessDate: setBonusEditBusinessDate,

  isAddingBonus,
  isUpdatingBonus,

  handleAddBonus,
  handleUpdateBonus,
  handleDeleteBonus,
  deletingBonusId,

  branchDailyTargetAmount,
  setBranchDailyTargetAmount,
  branchDailyTargetNote,
  setBranchDailyTargetNote,
  branchDailyTargetBusinessDate,
  setBranchDailyTargetBusinessDate,
  isAddingBranchDailyTarget,
  handleAddBranchDailyTarget,
  editingBranchDailyTarget,
  setEditingBranchDailyTarget,
  editBranchDailyTargetAmount,
  setEditBranchDailyTargetAmount,
  editBranchDailyTargetNote,
  setEditBranchDailyTargetNote,
  editBranchDailyTargetBusinessDate,
  setEditBranchDailyTargetBusinessDate,
  isUpdatingBranchDailyTarget,
  handleUpdateBranchDailyTarget,
  handleDeleteBranchDailyTarget,
  deletingBranchDailyTargetId,
} = bonusesHook;

  const [search, setSearch] = useState("");
  const [tableSort, setTableSort] =
  useState({
    key: "date",
    direction: "desc"
  });
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedEmployee, setSelectedEmployee] = useState("all");

const handleTableSort = (key) => {

  setTableSort(prev => ({

    key,

    direction:
      prev.key === key &&
      prev.direction === "asc"
        ? "desc"
        : "asc"

  }));

};
const filteredExpenses = useMemo(() => {

  return expenses.filter(e =>

  (
    isBusinessDateInRange(e, fromDate, toDate)
  )

  &&

  (selectedCategory === "all" ||
    e.category === selectedCategory)

  &&

  (
    (e.note || "")
      .toLowerCase()
      .includes(search.toLowerCase())

    ||

    (e.category || "")
      .toLowerCase()
      .includes(search.toLowerCase())

    ||

    String(e.amount || "")
      .includes(search)
  )

  );

},[
  expenses,
  fromDate,
  toDate,
  selectedCategory,
  search
]);
const activeFilteredExpenses = filteredExpenses.filter(isActiveFinancialRecord);
const totalExpenses = activeFilteredExpenses.reduce(
  (sum, expense) => sum + (expense.amount || 0),
  0
);



const categoryTotals = useMemo(
  () => calculateCategoryTotals(activeFilteredExpenses),
  [activeFilteredExpenses]
);

const topCategory = useMemo(
  () => getTopCategory(categoryTotals),
  [categoryTotals]
);

// Role changes can happen while this page remains mounted. Mask sensitive arrays
// synchronously (not only after the hooks' effects clear their state) so a user
// who loses access cannot briefly see or export stale loans/bonuses.
const visibleLoans = useMemo(
  () => canViewLoansAndBonuses ? loans : [],
  [canViewLoansAndBonuses, loans]
);
const visibleBonuses = useMemo(
  () => canViewLoansAndBonuses ? bonuses : [],
  [canViewLoansAndBonuses, bonuses]
);
const visibleBranchDailyTargets = useMemo(
  () => canViewLoansAndBonuses ? branchDailyTargets : [],
  [canViewLoansAndBonuses, branchDailyTargets]
);

const employeeNames = useMemo(
  () => getEmployeeNames(visibleLoans, visibleBonuses),
  [visibleLoans, visibleBonuses]
);

const filteredLoans = useMemo(() => {
  if (!canViewLoansAndBonuses) return [];

  return visibleLoans.filter((loan) => {
    const employeeOk = selectedEmployee === "all" ||
      String(loan.employeeName || "").trim() === String(selectedEmployee || "").trim() ||
      String(loan.employeeId || "").trim() === String(selectedEmployee || "").trim();
    return employeeOk && isBusinessDateInRange(loan, fromDate, toDate);
  });
}, [canViewLoansAndBonuses, visibleLoans, selectedEmployee, fromDate, toDate]);

const filteredBonuses = useMemo(() => {
  if (!canViewLoansAndBonuses) return [];

  return visibleBonuses.filter((bonus) => {
    const employeeOk = selectedEmployee === "all" || bonus.employeeId === selectedEmployee;
    return employeeOk && isBusinessDateInRange(bonus, fromDate, toDate);
  });
}, [canViewLoansAndBonuses, visibleBonuses, selectedEmployee, fromDate, toDate]);

const filteredBranchDailyTargets = useMemo(() => {
  if (!canViewLoansAndBonuses) return [];

  return visibleBranchDailyTargets
    .filter((target) => isBusinessDateInRange(target, fromDate, toDate))
    .sort((a, b) => (
      getRecordBusinessDate(b, ["createdAt"]).localeCompare(
        getRecordBusinessDate(a, ["createdAt"])
      )
    ));
}, [canViewLoansAndBonuses, visibleBranchDailyTargets, fromDate, toDate]);

const recordsForLockCheck = useMemo(() => {
  if (!canViewLoansAndBonuses || tab === "expenses") return filteredExpenses;
  if (tab === "loans") return filteredLoans;
  return [...filteredBonuses, ...filteredBranchDailyTargets];
}, [canViewLoansAndBonuses, tab, filteredExpenses, filteredLoans, filteredBonuses, filteredBranchDailyTargets]);

// Only subscribe to closing dates represented in the currently visible table.
// This avoids loading the branch's entire daily-closing history just to decide
// whether the visible rows can be edited or cancelled.
const closingQueryGroups = useMemo(() => {
  const datesByBranch = new Map();
  recordsForLockCheck.forEach((record) => {
    const branchId = String(record?.branchId || "").trim();
    const businessDate = normalizeBusinessDateKey(getRecordBusinessDate(record, ["createdAt"]));
    if (!branchId || !businessDate) return;
    if (!datesByBranch.has(branchId)) datesByBranch.set(branchId, new Set());
    const storedDate = businessDate.split("-").map(Number).join("-");
    datesByBranch.get(branchId).add(storedDate);
  });

  const groups = [];
  for (const [branchId, dateSet] of datesByBranch.entries()) {
    const dates = [...dateSet].sort();
    for (let index = 0; index < dates.length; index += 30) {
      groups.push({ branchId, businessDates: dates.slice(index, index + 30) });
    }
  }
  return groups;
}, [recordsForLockCheck]);
const closingQueryKey = JSON.stringify(closingQueryGroups);

useEffect(() => {
  let active = true;
  let failed = false;
  const snapshots = new Map();
  const unsubscribers = [];
  setClosingState({ scopeKey: closingScopeKey, queryKey: closingQueryKey, loaded: false, closedKeys: [] });

  if (!user) return undefined;
  if (!closingQueryGroups.length) {
    setClosingState({ scopeKey: closingScopeKey, queryKey: closingQueryKey, loaded: true, closedKeys: [] });
    return undefined;
  }

  const handleError = (error) => {
    if (!active || failed) return;
    failed = true;
    console.error("Expense actions closing-status load failed:", error);
    setClosingState({ scopeKey: closingScopeKey, queryKey: closingQueryKey, loaded: false, closedKeys: [] });
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };

  // Assistant Managers can read expenses but not the sensitive daily-closing
  // amounts. Return only the open/closed flags through a scoped callable.
  if (normalizeRole(user?.role) === "assistant_manager") {
    const getBusinessDayStatuses = httpsCallable(functions, "getBusinessDayStatuses");
    // Keep each callable request within the server's limits (20 groups / 300 dates)
    // even when the user clears the date filter and the table spans a long history.
    const requestChunks = [];
    let currentGroups = [];
    let currentDateCount = 0;
    for (const group of closingQueryGroups) {
      if (currentGroups.length >= 20 || currentDateCount + group.businessDates.length > 300) {
        requestChunks.push(currentGroups);
        currentGroups = [];
        currentDateCount = 0;
      }
      currentGroups.push(group);
      currentDateCount += group.businessDates.length;
    }
    if (currentGroups.length) requestChunks.push(currentGroups);

    Promise.all(requestChunks.map((groups) => getBusinessDayStatuses({ groups })))
      .then((results) => {
        if (!active) return;
        const closedKeys = results.flatMap((result) =>
          Array.isArray(result.data?.closedKeys) ? result.data.closedKeys : []
        );
        setClosingState({
          scopeKey: closingScopeKey,
          queryKey: closingQueryKey,
          loaded: true,
          closedKeys: [...new Set(closedKeys)],
        });
      })
      .catch(handleError);
    return () => { active = false; };
  }

  closingQueryGroups.forEach((group, index) => {
    const closingQuery = query(
      collection(db, "dailyClosings"),
      where("branchId", "==", group.branchId),
      where("businessDate", "in", group.businessDates)
    );
    const unsubscribe = onSnapshot(
      closingQuery,
      (snapshot) => {
        if (!active || failed) return;
        snapshots.set(index, snapshot.docs.map((document) => ({ id: document.id, ...document.data() })));
        if (snapshots.size !== closingQueryGroups.length) return;
        const closedKeys = [...snapshots.values()].flat()
          .filter((closing) => closing?.status !== "reopened")
          .map((closing) => {
            const dateKey = normalizeBusinessDateKey(closing?.businessDate);
            return closing?.branchId && dateKey ? `${closing.branchId}::${dateKey}` : "";
          })
          .filter(Boolean);
        setClosingState({ scopeKey: closingScopeKey, queryKey: closingQueryKey, loaded: true, closedKeys });
      },
      handleError
    );
    unsubscribers.push(unsubscribe);
  });

  return () => {
    active = false;
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
}, [user, closingScopeKey, closingQueryKey, closingQueryGroups]);

const isRecordDayOpen = (record) => {
  if (closingState.scopeKey !== closingScopeKey || closingState.queryKey !== closingQueryKey || !closingState.loaded) return null;
  const branchId = String(record?.branchId || "").trim();
  const businessDate = normalizeBusinessDateKey(getRecordBusinessDate(record, ["createdAt"]));
  if (!branchId || !businessDate) return null;
  return !closingState.closedKeys.includes(`${branchId}::${businessDate}`);
};






const exportToExcel = async () => {
  if (!canViewLoansAndBonuses && tab !== "expenses") return;

  let data = [];

  if (tab === "expenses") {
    data = filteredExpenses.map(e => ({
      amount: e.amount,
      category: e.category || "عام",
      note: e.note || "",
      date: getRecordBusinessDate(e, ["createdAt"]),
      status: isActiveFinancialRecord(e) ? t("expenses.activeRecord") : t("expenses.cancelledRecord"),
      cancellationDetails: getCancellationDetails(e, lang),
    }));
  }

  if (tab === "loans") {
  data = filteredLoans.map(l => ({
    employee: l.employeeName,
    amount: l.amount,
    note: l.note || "",
    date: getRecordBusinessDate(l, ["createdAt"]),
    status: isActiveFinancialRecord(l) ? t("expenses.activeRecord") : t("expenses.cancelledRecord"),
    cancellationDetails: getCancellationDetails(l, lang),
  }));
}

  if (tab === "bonus") {
    data = [
      ...filteredBonuses.map((bonus) => ({
        type: "Employee Bonus",
        employee: bonus.employeeName,
        branch: bonus.branchName || bonus.branchId || "",
        amount: bonus.amount,
        note: bonus.note || "",
        date: getRecordBusinessDate(bonus, ["createdAt"]),
        status: isActiveFinancialRecord(bonus) ? t("expenses.activeRecord") : t("expenses.cancelledRecord"),
        cancellationDetails: getCancellationDetails(bonus, lang),
      })),
      ...filteredBranchDailyTargets.map((target) => ({
        type: "Branch Daily Bonus",
        employee: "",
        branch: target.branchName || target.branchId || "",
        amount: target.amount,
        note: target.note || "",
        date: getRecordBusinessDate(target, ["createdAt"]),
        status: isActiveFinancialRecord(target) ? t("expenses.activeRecord") : t("expenses.cancelledRecord"),
        cancellationDetails: getCancellationDetails(target, lang),
      })),
    ];
}

  const { createExcelWorkbook, addJsonWorksheet, downloadExcelWorkbook } =
    await import("../../utils/excelExport");
  const workbook = createExcelWorkbook();
  addJsonWorksheet(workbook, tab, data);

  const saved = await downloadExcelWorkbook(
    workbook,
    `${tab}-${getBusinessDateKey(new Date())}`
  );

  if (saved) {
    toast.success(t("expenses.exportSuccess"));
  }
};


  return (
    <div style={page}>
  <div style={container}>

      <ExpenseHeader />
      <ExpenseTabs
  activeTab={tab}
  allowedTabs={canViewLoansAndBonuses ? undefined : ["expenses"]}
  onChange={setTab}
  resetFilters={() => {
    setSearch("");
    setSelectedCategory("all");
    setSelectedEmployee("all");
  }}
/>
<ExpenseToolbar
  tab={tab}
  fromDate={fromDate}
  toDate={toDate}
  setFromDate={setFromDate}
  setToDate={setToDate}
  search={search}
  setSearch={setSearch}
  selectedCategory={selectedCategory}
  setSelectedCategory={setSelectedCategory}
  selectedEmployee={selectedEmployee}
  setSelectedEmployee={setSelectedEmployee}
  filterCategories={filterCategories}
  employeeNames={employeeNames}
  onExport={exportToExcel}
/>
<AppFilterChips
  filters={[
    fromDate && {
      key: "fromDate",
      label: `${t("common.from")}: ${fromDate}`,
    },

    toDate && {
      key: "toDate",
      label: `${t("common.to")}: ${toDate}`,
    },

    search && {
      key: "search",
      label: `${t("common.search")}: ${search}`,
    },

    tab === "expenses" &&
      selectedCategory !== "all" && {
        key: "category",
        label: selectedCategory,
      },

    tab !== "expenses" &&
      selectedEmployee !== "all" && {
        key: "employee",
        label: selectedEmployee,
      },
  ].filter(Boolean)}
  onRemove={(key) => {
    switch (key) {
      case "fromDate":
        setFromDate("");
        break;

      case "toDate":
        setToDate("");
        break;

      case "search":
        setSearch("");
        break;

      case "category":
        setSelectedCategory("all");
        break;

      case "employee":
        setSelectedEmployee("all");
        break;

      default:
        break;
    }
  }}
  onClear={() => {
    setFromDate("");
    setToDate("");
    setSearch("");
    setSelectedCategory("all");
    setSelectedEmployee("all");
  }}
/>
{((tab === "expenses" && expensesHook.loadingExpenses) ||
  (tab === "loans" && loansHook.loadingLoans) ||
  (tab === "bonus" && (bonusesHook.loadingBonuses || bonusesHook.loadingBranchDailyTargets))) && (
  <div role="status" style={{ padding: 12 }}>{t("common.loading")}</div>
)}
{((tab === "expenses" && expensesHook.expensesError) ||
  (tab === "loans" && loansHook.loansError) ||
  (tab === "bonus" && (bonusesHook.bonusesError || bonusesHook.branchDailyTargetsError))) && (
  <div role="alert" style={{ padding: 12, color: "var(--aps-danger)" }}>{t("common.error")}</div>
)}
{branchToUse === ALL_ASSIGNED_BRANCHES && (
  <label style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0", color: theme.colors.text }}>
    <span>{t("topbar.selectBranchForOperation")}</span>
    <select
      value={operationBranchId}
      onChange={(event) => setOperationBranchId(event.target.value)}
      style={{ minWidth: 220, padding: 8, borderRadius: 8 }}
    >
      <option value="">{t("topbar.selectBranchForOperation")}</option>
      {authorizedBranches.map((branch) => (
        <option key={branch.id} value={branch.id}>{branch.name || branch.id}</option>
      ))}
    </select>
  </label>
)}
{tab === "expenses" && (
  <ExpensesSection
    totalExpenses={totalExpenses}
    topCategory={topCategory}
    categoryTotals={categoryTotals}
    formatMoney={formatMoney}

    amount={amount}
    setAmount={setAmount}
    category={category}
    setCategory={setCategory}
    expenseCategories={expenseCategories}
    customCategory={customCategory}
    setCustomCategory={setCustomCategory}
    note={note}
    setNote={setNote}
    businessDate={businessDate}
    setBusinessDate={setBusinessDate}
    isAddingExpense={isAddingExpense}
    handleAddExpense={handleAddExpense}
    selectedEmployee={selectedEmployee}
    tableSort={tableSort}
    handleTableSort={handleTableSort}
    filteredExpenses={filteredExpenses}
    activeFilteredExpenses={activeFilteredExpenses}
    branches={authorizedBranches}
    sortItems={(items) =>
  sortItems(items, tableSort)
}

    setEditingExpense={setEditingExpense}
    setEditAmount={setEditAmount}
    setEditNote={setEditNote}
    setEditCategory={setEditCategory}
    handleDeleteExpense={handleDeleteExpense}
    deletingExpenseId={deletingExpenseId}
    isRecordDayOpen={isRecordDayOpen}
  />
)}

      {/*  اختار فرع */}
      {user?.role === "owner" && !selectedBranch && (
        <p style={{ color: theme.colors.muted }}>
          {t("branches.select")}
        </p>
      )}

      {/*  Add */}

<EditExpenseDialog
  open={!!editingExpense}
  onClose={() => setEditingExpense(null)}
  amount={editAmount}
  setAmount={setEditAmount}
  note={editNote}
  setNote={setEditNote}
  category={editCategory}
  setCategory={setEditCategory}
  customCategory={customCategory}
  setCustomCategory={setCustomCategory}
  categories={expenseCategories}
  businessDate={editBusinessDate}
  setBusinessDate={setEditBusinessDate}
  loading={isUpdatingExpense}
  onSubmit={handleUpdateExpense}
/>
<EditLoanDialog
  open={canViewLoansAndBonuses && !!editingLoan}
  onClose={() => setEditingLoan(null)}
  employee={editEmployeeData}
  setEmployee={setEditEmployeeData}
  employees={loansHook.editBranchEmployees}
  amount={loanEditAmount}
  setAmount={setLoanEditAmount}
  note={loanEditNote}
  setNote={setLoanEditNote}
  businessDate={loanEditBusinessDate}
  setBusinessDate={setLoanEditBusinessDate}
  loading={isUpdatingLoan}
  onSubmit={handleUpdateLoan}
/>
<EditBonusDialog
  open={canViewLoansAndBonuses && !!editingBonus}
  onClose={() => setEditingBonus(null)}
  employee={bonusEditEmployee}
  setEmployee={setBonusEditEmployee}
  employees={bonusesHook.editBranchEmployees}
  amount={bonusEditAmount}
  setAmount={setBonusEditAmount}
  note={bonusEditNote}
  setNote={setBonusEditNote}
  businessDate={bonusEditBusinessDate}
  setBusinessDate={setBonusEditBusinessDate}
  loading={isUpdatingBonus}
  onSubmit={handleUpdateBonus}
/>
<EditBranchDailyTargetDialog
  open={canViewLoansAndBonuses && !!editingBranchDailyTarget}
  onClose={() => setEditingBranchDailyTarget(null)}
  amount={editBranchDailyTargetAmount}
  setAmount={setEditBranchDailyTargetAmount}
  note={editBranchDailyTargetNote}
  setNote={setEditBranchDailyTargetNote}
  businessDate={editBranchDailyTargetBusinessDate}
  setBusinessDate={setEditBranchDailyTargetBusinessDate}
  loading={isUpdatingBranchDailyTarget}
  onSubmit={handleUpdateBranchDailyTarget}
/>

{canViewLoansAndBonuses && tab === "loans" && (
  <LoansSection
    employeeLoans={filteredLoans}
    branches={authorizedBranches}
    formatMoney={formatMoney}

    branchEmployees={branchEmployees}

    selectedLoanEmployee={selectedLoanEmployee}
    setSelectedLoanEmployee={setSelectedLoanEmployee}

    loanAmount={loanAmount}
    setLoanAmount={setLoanAmount}

    loanNote={loanNote}
    setLoanNote={setLoanNote}

    businessDate={loanBusinessDate}
    setBusinessDate={setLoanBusinessDate}

    isAddingLoan={isAddingLoan}
    handleAddLoan={handleAddLoan}

    tableSort={tableSort}
    handleTableSort={handleTableSort}
    sortItems={(items) =>
  sortItems(items, tableSort)
}

    setEditingLoan={setEditingLoan}
    setEditEmployeeData={setEditEmployeeData}
    setEditAmount={setLoanEditAmount}
    setEditNote={setLoanEditNote}
    handleDeleteLoan={handleDeleteLoan}
    deletingLoanId={deletingLoanId}
    isRecordDayOpen={isRecordDayOpen}
/>
)}


{canViewLoansAndBonuses && tab === "bonus" && (
  <BonusesSection
     employeeBonuses={filteredBonuses}
     branches={authorizedBranches}
    formatMoney={formatMoney}

    branchEmployees={branchEmployees}

    selectedBonusEmployee={selectedBonusEmployee}
    setSelectedBonusEmployee={setSelectedBonusEmployee}

    bonusAmount={bonusAmount}
    setBonusAmount={setBonusAmount}

    bonusNote={bonusNote}
    setBonusNote={setBonusNote}

    businessDate={bonusBusinessDate}
    setBusinessDate={setBonusBusinessDate}

    isAddingBonus={isAddingBonus}
    handleAddBonus={handleAddBonus}

    tableSort={tableSort}
    handleTableSort={handleTableSort}
    sortItems={(items) =>
  sortItems(items, tableSort)
}

    setEditingBonus={setEditingBonus}
    setEditEmployeeData={setBonusEditEmployee}
    setEditAmount={setBonusEditAmount}
    setEditNote={setBonusEditNote}
    branchDailyTargets={filteredBranchDailyTargets}
    writeBranchId={writeBranchId}
    writeBranchName={authorizedBranches.find((branch) => branch.id === writeBranchId)?.name || ""}
    branchDailyTargetAmount={branchDailyTargetAmount}
    setBranchDailyTargetAmount={setBranchDailyTargetAmount}
    branchDailyTargetNote={branchDailyTargetNote}
    setBranchDailyTargetNote={setBranchDailyTargetNote}
    branchDailyTargetBusinessDate={branchDailyTargetBusinessDate}
    setBranchDailyTargetBusinessDate={setBranchDailyTargetBusinessDate}
    isAddingBranchDailyTarget={isAddingBranchDailyTarget}
    handleAddBranchDailyTarget={handleAddBranchDailyTarget}
    onEditBranchDailyTarget={(target) => {
      setEditingBranchDailyTarget(target);
      setEditBranchDailyTargetAmount(String(target.amount ?? ""));
      setEditBranchDailyTargetNote(target.note || "");
    }}
    handleDeleteBonus={handleDeleteBonus}
    deletingBonusId={deletingBonusId}
    handleDeleteBranchDailyTarget={handleDeleteBranchDailyTarget}
    deletingBranchDailyTargetId={deletingBranchDailyTargetId}
    isRecordDayOpen={isRecordDayOpen}
  />
)}

    </div>
      </div>
  );
}


const page = {
  background: "var(--aps-surface)",
  minHeight: "100vh",
  padding: "20px"
};

const container = {
  width: "100%",
  maxWidth: 1600,
  margin: "0 auto",
  padding: "0 20px"
};
