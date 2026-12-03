import { useState, useEffect, useMemo } from "react";
import {
  collection,
  doc,
  getDoc,
} from "firebase/firestore";

import toast from "../../../utils/localizedToast";
import { localizedConfirm, localizedPrompt } from "../../../utils/localizedDialogs";

import { db } from "../../../firebaseDb";
import { subscribeBranchScopedCollection } from "../../../constants/branches";
import {
  createLoanService,
  updateLoanService,
  cancelLoanService,
} from "../services/expensesService";
import {
  getTodayBusinessDate,
  getRecordBusinessDate,
  matchesBusinessDateRange,
} from "../utils/businessDate";

export default function useLoans({ branchId, writeBranchId = branchId, role, user, t }) {
  const [loans, setLoans] = useState([]);
  const [loadingLoans, setLoadingLoans] = useState(true);
  const [loansError, setLoansError] = useState(null);
  const [branchEmployees, setBranchEmployees] = useState([]);
  const [editBranchEmployees, setEditBranchEmployees] = useState([]);
  const [selectedLoanEmployee, setSelectedLoanEmployee] = useState(null);

  const [loanAmount, setLoanAmount] = useState("");
  const [loanNote, setLoanNote] = useState("");
  const [businessDate, setBusinessDate] = useState(getTodayBusinessDate);

  const [editingLoan, setEditingLoan] = useState(null);
  const [editEmployeeData, setEditEmployeeData] = useState(null);
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editBusinessDate, setEditBusinessDate] = useState("");

  const [isAddingLoan, setIsAddingLoan] = useState(false);
  const [isUpdatingLoan, setIsUpdatingLoan] = useState(false);
  const [deletingLoanId, setDeletingLoanId] = useState(null);

  useEffect(() => {
    if (!writeBranchId || writeBranchId === "all" || writeBranchId === "__all_assigned__") {
      setBranchEmployees([]);
      return;
    }

    let cancelled = false;
    const loadEmployees = async () => {
      try {
        const snap = await getDoc(doc(db, "branches", writeBranchId));
        if (cancelled) return;
        setBranchEmployees(snap.exists() ? snap.data().employees || [] : []);
      } catch (err) {
        console.error("Load branch employees error:", err);
        if (!cancelled) setBranchEmployees([]);
      }
    };

    loadEmployees();
    return () => { cancelled = true; };
  }, [writeBranchId]);

  useEffect(() => {
    let cancelled = false;
    setEditBranchEmployees([]);
    const storedBranchId = editingLoan?.branchId;
    if (!storedBranchId || storedBranchId === "all" || storedBranchId === "__all_assigned__") {
      return () => { cancelled = true; };
    }

    getDoc(doc(db, "branches", storedBranchId))
      .then((snap) => {
        if (cancelled) return;
        const employees = snap.exists() ? snap.data()?.employees : null;
        setEditBranchEmployees(Array.isArray(employees)
          ? employees.filter((employee) => employee && typeof employee.id === "string" && employee.id.trim() && typeof employee.name === "string" && employee.name.trim())
          : []);
      })
      .catch((error) => {
        console.error("Load loan record branch employees error:", error);
        if (!cancelled) setEditBranchEmployees([]);
      });

    return () => { cancelled = true; };
  }, [editingLoan?.branchId]);

  useEffect(() => {
    let active = true;
    setLoans([]);
    setLoadingLoans(true);
    setLoansError(null);
    if (!user || !branchId) { setLoadingLoans(false); return undefined; }
    const unsubscribe = subscribeBranchScopedCollection({
      collectionRef: collection(db, "loans"),
      user,
      selectedBranch: branchId,
      orderByField: "createdAt",
      onData: (rows) => { if (active) { setLoans(rows); setLoadingLoans(false); } },
      onError: (error) => {
        if (!active) return;
        setLoans([]);
        setLoansError(error);
        setLoadingLoans(false);
        console.error("Loans snapshot error:", error);
        toast.error(t?.("common.error") || "Loan loading failed");
      },
    });
    return () => { active = false; unsubscribe(); };
  }, [branchId, role, user, t]);

  useEffect(() => {
    setEditBusinessDate(editingLoan ? getRecordBusinessDate(editingLoan) : "");
  }, [editingLoan]);

  const handleAddLoan = async () => {
    if (isAddingLoan) return;
    if (!writeBranchId || writeBranchId === "all" || writeBranchId === "__all_assigned__") return toast.error("اختر فرع محدد أولًا");
    if (!selectedLoanEmployee || !loanAmount) return toast.error("اختر الموظف وأدخل المبلغ");
    if (!Number.isFinite(Number(loanAmount)) || Number(loanAmount) <= 0) return toast.error("أدخل مبلغًا صحيحًا");
    if (!businessDate) return toast.error("اختر تاريخ العملية");

    try {
      setIsAddingLoan(true);
      await createLoanService({
        employeeId: selectedLoanEmployee.id,
        employeeName: selectedLoanEmployee.name,
        amount: Number(loanAmount),
        note: loanNote,
        branchId: writeBranchId,
        businessDate,
      });
      setSelectedLoanEmployee(null);
      setLoanAmount("");
      setLoanNote("");
      setBusinessDate(getTodayBusinessDate());
      toast.success("تم إضافة السلفة");
    } catch (err) {
      console.error("Create loan error:", err);
      toast.error(err || "حدث خطأ أثناء إضافة السلفة");
    } finally {
      setIsAddingLoan(false);
    }
  };

  const handleUpdateLoan = async () => {
    if (!editingLoan || isUpdatingLoan) return;
    if (!editEmployeeData) return toast.error("اختر الموظف");
    if (!Number.isFinite(Number(editAmount)) || Number(editAmount) <= 0) return toast.error("أدخل مبلغًا صحيحًا");
    if (!editBusinessDate) return toast.error("اختر تاريخ العملية");

    try {
      setIsUpdatingLoan(true);
      await updateLoanService({
        id: editingLoan.id,
        employeeId: editEmployeeData.id,
        employeeName: editEmployeeData.name,
        amount: Number(editAmount),
        note: editNote,
        businessDate: editBusinessDate,
      });
      setEditingLoan(null);
      setEditBusinessDate("");
      toast.success("تم تعديل السلفة");
    } catch (err) {
      console.error("Update loan error:", err);
      toast.error(err || "حصل خطأ أثناء التعديل");
    } finally {
      setIsUpdatingLoan(false);
    }
  };

  const employeeLoans = useMemo(() => loans, [loans]);

  const handleDeleteLoan = async (record) => {
    if (!record?.id || deletingLoanId) return;
    if (!localizedConfirm(t("expenses.confirmCancelLoan"))) return;
    const reason = localizedPrompt(t("expenses.cancellationReasonPrompt"), "");
    if (reason === null) return;

    try {
      setDeletingLoanId(record.id);
      await cancelLoanService({ id: record.id, reason: reason.trim() });
      toast.success(t("expenses.loanCancelled"));
    } catch (error) {
      console.error("Cancel loan error:", error);
      toast.error(error || t("common.error"));
    } finally {
      setDeletingLoanId(null);
    }
  };



  const getFilteredLoans = ({ selectedEmployee, fromDate, toDate }) => {
    return employeeLoans.filter((loan) => {
      const employeeOk =
        selectedEmployee === "all" ||
        String(loan.employeeName || "").trim() === String(selectedEmployee || "").trim() ||
        String(loan.employeeId || "").trim() === String(selectedEmployee || "").trim();
      return employeeOk && matchesBusinessDateRange(loan, fromDate, toDate);
    });
  };

  return {
    loans,
    loadingLoans,
    loansError,
    employeeLoans,
    branchEmployees,
    editBranchEmployees,
    selectedLoanEmployee,
    setSelectedLoanEmployee,
    loanAmount,
    setLoanAmount,
    loanNote,
    setLoanNote,
    businessDate,
    setBusinessDate,
    editingLoan,
    setEditingLoan,
    editEmployeeData,
    setEditEmployeeData,
    editAmount,
    setEditAmount,
    editNote,
    setEditNote,
    editBusinessDate,
    setEditBusinessDate,
    isAddingLoan,
    isUpdatingLoan,
    deletingLoanId,
    handleAddLoan,
    handleUpdateLoan,
    handleDeleteLoan,
    getFilteredLoans,
  };
}
