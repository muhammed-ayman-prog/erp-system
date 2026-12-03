import { useState, useEffect } from "react";
import {
  collection,
} from "firebase/firestore";

import toast from "../../../utils/localizedToast";
import { localizedConfirm, localizedPrompt } from "../../../utils/localizedDialogs";

import { db } from "../../../firebaseDb";
import { subscribeBranchScopedCollection } from "../../../constants/branches";

import {
  createExpenseService,
  updateExpenseService,
  cancelExpenseService,
} from "../services/expensesService";

import {
  getTodayBusinessDate,
  getRecordBusinessDate,
} from "../utils/businessDate";

export default function useExpenses({ branchId, writeBranchId = branchId, role, user, t }) {
  const [expenses, setExpenses] = useState([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [expensesError, setExpensesError] = useState(null);

  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [businessDate, setBusinessDate] = useState(
    getTodayBusinessDate
  );

  const [category, setCategory] = useState("إيجار");
  const [customCategory, setCustomCategory] = useState("");
  const [savedCategories, setSavedCategories] = useState([]);

  const [editingExpense, setEditingExpense] = useState(null);
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editCategory, setEditCategory] = useState("عام");
  const [editBusinessDate, setEditBusinessDate] = useState("");

  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const [isUpdatingExpense, setIsUpdatingExpense] = useState(false);
  const [deletingExpenseId, setDeletingExpenseId] = useState(null);

  // =========================================
  // LOAD EXPENSES
  // =========================================

useEffect(() => {
  let active = true;
  setExpenses([]);
  setLoadingExpenses(true);
  setExpensesError(null);
  if (!user || !branchId) {
    setLoadingExpenses(false);
    return undefined;
  }

  const unsubscribe = subscribeBranchScopedCollection({
    collectionRef: collection(db, "expenses"),
    user,
    selectedBranch: branchId,
    orderByField: "createdAt",
    onData: (rows) => {
      if (!active) return;
      setExpenses(rows);
      setLoadingExpenses(false);
    },
    onError: (error) => {
      if (!active) return;
      console.error("EXPENSES SNAPSHOT ERROR:", error);
      setExpensesError(error);
      setExpenses([]);
      setLoadingExpenses(false);
      toast.error(t("common.error"));
    },
  });

  return () => { active = false; unsubscribe(); };
}, [branchId, role, user, t]);

  // =========================================
  // SAVED CATEGORIES
  // =========================================

  useEffect(() => {
    const existingCategories = expenses
      .map((expense) => expense.category)
      .filter(Boolean);

    setSavedCategories([
      ...new Set(existingCategories),
    ]);
  }, [expenses]);

  // =========================================
  // EDIT BUSINESS DATE
  // =========================================

  useEffect(() => {
    setEditBusinessDate(
      editingExpense
        ? getRecordBusinessDate(editingExpense)
        : ""
    );
  }, [editingExpense]);

  // =========================================
  // ADD EXPENSE
  // =========================================

  const handleAddExpense = async () => {
    if (isAddingExpense) return;

    if (!writeBranchId || writeBranchId === "all" || writeBranchId === "__all_assigned__") {
      toast.error("اختر فرع محدد أولًا");
      return;
    }

    if (
      !amount ||
      !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0
    ) {
      toast.error(t("expenses.enterAmount"));
      return;
    }

    if (!businessDate) {
      toast.error("اختر تاريخ العملية");
      return;
    }

    const finalCategory =
      category === " تصنيف جديد"
        ? customCategory.trim()
        : category;

    if (!finalCategory) {
      toast.error("اكتب التصنيف");
      return;
    }

    try {
      setIsAddingExpense(true);

      await createExpenseService({
        amount: Number(amount),
        note,
        category: finalCategory,
        branchId: writeBranchId,
        businessDate,
      });


      setAmount("");
      setNote("");
      setBusinessDate(getTodayBusinessDate());
      setCategory("إيجار");
      setCustomCategory("");

      toast.success("تم إضافة المصروف");
    } catch (err) {
      console.error("CREATE EXPENSE ERROR:", {
        code: err?.code,
        message: err?.message,
        details: err?.details,
        branchId,
        businessDate,
      });

      toast.error(
        err || t("common.error")
      );
    } finally {
      setIsAddingExpense(false);
    }
  };

  // =========================================
  // UPDATE EXPENSE
  // =========================================

  const handleUpdateExpense = async () => {
    if (!editingExpense || isUpdatingExpense) return;

    if (
      !editAmount ||
      !Number.isFinite(Number(editAmount)) ||
      Number(editAmount) <= 0
    ) {
      toast.error(t("expenses.enterAmount"));
      return;
    }

    if (!editBusinessDate) {
      toast.error("اختر تاريخ العملية");
      return;
    }

    const finalCategory =
      editCategory === " تصنيف جديد"
        ? customCategory.trim()
        : editCategory;

    if (!finalCategory) {
      toast.error("اكتب التصنيف");
      return;
    }

    try {
      setIsUpdatingExpense(true);

      await updateExpenseService({
        id: editingExpense.id,
        amount: Number(editAmount),
        note: editNote,
        category: finalCategory,
        businessDate: editBusinessDate,
      });


      setEditingExpense(null);
      setEditBusinessDate("");

      toast.success("تم تعديل المصروف");
    } catch (err) {
      console.error("UPDATE EXPENSE ERROR:", {
        code: err?.code,
        message: err?.message,
        details: err?.details,
        expenseId: editingExpense.id,
        businessDate: editBusinessDate,
      });

      toast.error(
        err || "حصل خطأ أثناء التعديل"
      );
    } finally {
      setIsUpdatingExpense(false);
    }
  };

  // =========================================
  // CATEGORIES
  // =========================================
  const handleDeleteExpense = async (record) => {
    if (!record?.id || deletingExpenseId) return;
    if (!localizedConfirm(t("expenses.confirmCancelExpense"))) return;
    const reason = localizedPrompt(t("expenses.cancellationReasonPrompt"), "");
    if (reason === null) return;

    try {
      setDeletingExpenseId(record.id);
      await cancelExpenseService({ id: record.id, reason: reason.trim() });
      toast.success(t("expenses.expenseCancelled"));
    } catch (error) {
      console.error("Cancel expense error:", error);
      toast.error(error || t("common.error"));
    } finally {
      setDeletingExpenseId(null);
    }
  };


  const defaultCategories = [
    "إيجار",
    "مرتبات",
    "مواصلات",
    "فواتير",
  ];

  const expenseCategories = [
    ...new Set([
      ...defaultCategories,
      ...savedCategories,
      " تصنيف جديد",
    ]),
  ];

  const filterCategories = expenseCategories.filter(
    (item) => item !== " تصنيف جديد"
  );

  // =========================================
  // RETURN
  // =========================================

    return {
    expenses,
    loadingExpenses,
    expensesError,

    amount,
    setAmount,

    note,
    setNote,

    category,
    setCategory,

    customCategory,
    setCustomCategory,

    businessDate,
    setBusinessDate,

    editingExpense,
    setEditingExpense,

    editAmount,
    setEditAmount,

    editNote,
    setEditNote,

    editCategory,
    setEditCategory,

    editBusinessDate,
    setEditBusinessDate,

    isAddingExpense,
    isUpdatingExpense,
    deletingExpenseId,

    handleAddExpense,
    handleUpdateExpense,
    handleDeleteExpense,

    expenseCategories,
    filterCategories,
  };
}
