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
import useExpenses from "./hooks/useExpenses";
import useLoans from "./hooks/useLoans";
import useBonuses from "./hooks/useBonuses";
import toast from "../../utils/localizedToast";
import { getRecordBusinessDate, getBusinessDateKey } from "../../utils/businessDay";
import AppFilterChips from "../../components/ui/AppFilterChips";
import { getTodayRange } from "../../utils/dateFilter";
import { getEffectiveBranchId, ALL_ASSIGNED_BRANCHES } from "../../utils/branchAccess";
import { getBranchesForUser } from "../../constants/branches";
const isBusinessDateInRange = (record, fromDate, toDate) => {
  if (!fromDate && !toDate) return true;
  const dateKey = getRecordBusinessDate(record, ["createdAt"]);
  return Boolean(dateKey && (!fromDate || dateKey >= fromDate) && (!toDate || dateKey <= toDate));
};
export default function Expenses() {
  const { t } = useTranslate();
  const { user } = useAuth();
  const { selectedBranch } = useApp();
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
const todayRange = getTodayRange();

const [fromDate, setFromDate] =
  useState(todayRange.fromDate);

const [toDate, setToDate] =
  useState(todayRange.toDate);
  const branchToUse = getEffectiveBranchId(user, selectedBranch);
  const writeBranchId = branchToUse === ALL_ASSIGNED_BRANCHES
    ? operationBranchId
    : branchToUse;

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
  branchId: branchToUse,
  role: user?.role,
  user,
  writeBranchId,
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
  expenseCategories,
  filterCategories,
} = expensesHook;
const bonusesHook = useBonuses({
  branchId: branchToUse,
  role: user?.role,
  user,
  writeBranchId,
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

  getFilteredLoans,
} = loansHook;

const {
  bonuses,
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

  getFilteredBonuses,
  getFilteredBranchDailyTargets,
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
const totalExpenses = filteredExpenses.reduce(
  (sum, expense) => sum + (expense.amount || 0),
  0
);



const categoryTotals = useMemo(
  () => calculateCategoryTotals(filteredExpenses),
  [filteredExpenses]
);

const topCategory = useMemo(
  () => getTopCategory(categoryTotals),
  [categoryTotals]
);

const employeeNames = useMemo(
  () => getEmployeeNames(loans, bonuses),
  [loans, bonuses]
);

const filteredLoans = getFilteredLoans({
  selectedEmployee,
  fromDate,
  toDate,
});

const filteredBonuses = getFilteredBonuses({
  selectedEmployee,
  fromDate,
  toDate,
});

const filteredBranchDailyTargets = getFilteredBranchDailyTargets({
  fromDate,
  toDate,
});






const exportToExcel = async () => {

  let data = [];

  if (tab === "expenses") {
    data = filteredExpenses.map(e => ({
      amount: e.amount,
      category: e.category || "عام",
      note: e.note || "",
      date: getRecordBusinessDate(e, ["createdAt"])
    }));
  }

  if (tab === "loans") {
  data = filteredLoans.map(l => ({
    employee: l.employeeName,
    amount: l.amount,
    note: l.note || "",
    date: getRecordBusinessDate(l, ["createdAt"])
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
      })),
      ...filteredBranchDailyTargets.map((target) => ({
        type: "Branch Daily Target",
        employee: "",
        branch: target.branchName || target.branchId || "",
        amount: target.amount,
        note: target.note || "",
        date: getRecordBusinessDate(target, ["createdAt"]),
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
    toast.success("تم تصدير التقرير");
  }
};


  return (
    <div style={page}>
  <div style={container}>

      <ExpenseHeader />
      <ExpenseTabs
  activeTab={tab}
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
    branches={authorizedBranches}
    sortItems={(items) =>
  sortItems(items, tableSort)
}

    setEditingExpense={setEditingExpense}
    setEditAmount={setEditAmount}
    setEditNote={setEditNote}
    setEditCategory={setEditCategory}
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
  open={!!editingLoan}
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
  open={!!editingBonus}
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
  open={!!editingBranchDailyTarget}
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

{tab === "loans" && (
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
/>
)}


{tab === "bonus" && (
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
