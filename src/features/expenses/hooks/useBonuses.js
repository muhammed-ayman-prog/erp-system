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
  createBonusService,
  updateBonusService,
  cancelBonusService,
  createBranchDailyTargetService,
  updateBranchDailyTargetService,
  cancelBranchDailyTargetService,
} from "../services/expensesService";
import {
  getTodayBusinessDate,
  getRecordBusinessDate,
  isValidBusinessDate,
  matchesBusinessDateRange,
} from "../utils/businessDate";

export default function useBonuses({ branchId, writeBranchId = branchId, role, user, t }) {
  const [bonuses, setBonuses] = useState([]);
  const [loadingBonuses, setLoadingBonuses] = useState(true);
  const [bonusesError, setBonusesError] = useState(null);
  const [branchDailyTargets, setBranchDailyTargets] = useState([]);
  const [loadingBranchDailyTargets, setLoadingBranchDailyTargets] = useState(true);
  const [branchDailyTargetsError, setBranchDailyTargetsError] = useState(null);
  const [branchEmployees, setBranchEmployees] = useState([]);
  const [editBranchEmployees, setEditBranchEmployees] = useState([]);

  const [selectedBonusEmployee, setSelectedBonusEmployee] = useState(null);

  const [bonusAmount, setBonusAmount] = useState("");
  const [bonusNote, setBonusNote] = useState("");
  const [businessDate, setBusinessDate] = useState(getTodayBusinessDate);

  const [branchDailyTargetAmount, setBranchDailyTargetAmount] = useState("");
  const [branchDailyTargetNote, setBranchDailyTargetNote] = useState("");
  const [branchDailyTargetBusinessDate, setBranchDailyTargetBusinessDate] = useState(getTodayBusinessDate);

  const [editingBonus, setEditingBonus] = useState(null);
  const [editEmployeeData, setEditEmployeeData] = useState(null);
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editBusinessDate, setEditBusinessDate] = useState("");

  const [editingBranchDailyTarget, setEditingBranchDailyTarget] = useState(null);
  const [editBranchDailyTargetAmount, setEditBranchDailyTargetAmount] = useState("");
  const [editBranchDailyTargetNote, setEditBranchDailyTargetNote] = useState("");
  const [editBranchDailyTargetBusinessDate, setEditBranchDailyTargetBusinessDate] = useState("");

  const [isAddingBonus, setIsAddingBonus] = useState(false);
  const [isUpdatingBonus, setIsUpdatingBonus] = useState(false);
  const [isAddingBranchDailyTarget, setIsAddingBranchDailyTarget] = useState(false);
  const [isUpdatingBranchDailyTarget, setIsUpdatingBranchDailyTarget] = useState(false);
  const [deletingBonusId, setDeletingBonusId] = useState(null);
  const [deletingBranchDailyTargetId, setDeletingBranchDailyTargetId] = useState(null);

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
    const storedBranchId = editingBonus?.branchId;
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
        console.error("Load bonus record branch employees error:", error);
        if (!cancelled) setEditBranchEmployees([]);
      });

    return () => { cancelled = true; };
  }, [editingBonus?.branchId]);

  useEffect(() => {
    let active = true;
    setBonuses([]);
    setLoadingBonuses(true);
    setBonusesError(null);
    if (!user || !branchId) { setLoadingBonuses(false); return undefined; }
    const unsubscribe = subscribeBranchScopedCollection({
      collectionRef: collection(db, "bonuses"),
      user,
      selectedBranch: branchId,
      orderByField: "createdAt",
      onData: (rows) => { if (active) { setBonuses(rows); setLoadingBonuses(false); } },
      onError: (error) => {
        if (!active) return;
        setBonuses([]);
        setBonusesError(error);
        setLoadingBonuses(false);
        console.error("Bonuses snapshot error:", error);
        toast.error(t?.("common.error") || "Bonus loading failed");
      },
    });
    return () => { active = false; unsubscribe(); };
  }, [branchId, role, user, t]);

  useEffect(() => {
    let active = true;
    setBranchDailyTargets([]);
    setLoadingBranchDailyTargets(true);
    setBranchDailyTargetsError(null);
    if (!user || !branchId) {
      setLoadingBranchDailyTargets(false);
      return undefined;
    }

    const unsubscribe = subscribeBranchScopedCollection({
      collectionRef: collection(db, "branchDailyTargets"),
      user,
      selectedBranch: branchId,
      orderByField: "createdAt",
      onData: (rows) => {
        if (active) {
          setBranchDailyTargets(rows);
          setLoadingBranchDailyTargets(false);
        }
      },
      onError: (error) => {
        if (!active) return;
        setBranchDailyTargets([]);
        setBranchDailyTargetsError(error);
        setLoadingBranchDailyTargets(false);
        console.error("Branch daily bonus snapshot error:", error);
        toast.error(t?.("common.error") || "Branch daily bonus loading failed");
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [branchId, role, user, t]);

  useEffect(() => {
    setEditBusinessDate(editingBonus ? getRecordBusinessDate(editingBonus) : "");
  }, [editingBonus]);

  useEffect(() => {
    setEditBranchDailyTargetBusinessDate(
      editingBranchDailyTarget ? getRecordBusinessDate(editingBranchDailyTarget) : ""
    );
  }, [editingBranchDailyTarget]);

  const handleAddBonus = async () => {
    if (isAddingBonus) return;
    if (!writeBranchId || writeBranchId === "all" || writeBranchId === "__all_assigned__") return toast.error("اختر فرع محدد أولًا");
    if (!selectedBonusEmployee || !bonusAmount) return toast.error("اختر الموظف وأدخل المبلغ");
    if (!Number.isFinite(Number(bonusAmount)) || Number(bonusAmount) <= 0) return toast.error("أدخل مبلغًا صحيحًا");
    if (!isValidBusinessDate(businessDate)) return toast.error("اختر تاريخ عملية صحيحًا، ولا يمكن اختيار تاريخ مستقبلي");

    try {
      setIsAddingBonus(true);
      await createBonusService({
        employeeId: selectedBonusEmployee.id,
        employeeName: selectedBonusEmployee.name,
        amount: Number(bonusAmount),
        note: bonusNote,
        branchId: writeBranchId,
        businessDate,
      });
      setSelectedBonusEmployee(null);
      setBonusAmount("");
      setBonusNote("");
      setBusinessDate(getTodayBusinessDate());
      toast.success("تم إضافة الحافز");
    } catch (err) {
      console.error("Create bonus error:", err);
      toast.error(err || "حدث خطأ أثناء إضافة الحافز");
    } finally {
      setIsAddingBonus(false);
    }
  };

  const handleUpdateBonus = async () => {
    if (!editingBonus || isUpdatingBonus) return;
    if (!editEmployeeData) return toast.error("اختر الموظف");
    if (!Number.isFinite(Number(editAmount)) || Number(editAmount) <= 0) return toast.error("أدخل مبلغًا صحيحًا");
    if (!isValidBusinessDate(editBusinessDate)) return toast.error("اختر تاريخ عملية صحيحًا، ولا يمكن اختيار تاريخ مستقبلي");

    try {
      setIsUpdatingBonus(true);
      await updateBonusService({
        id: editingBonus.id,
        employeeId: editEmployeeData.id,
        employeeName: editEmployeeData.name,
        amount: Number(editAmount),
        note: editNote,
        businessDate: editBusinessDate,
      });
      setEditingBonus(null);
      setEditBusinessDate("");
      toast.success("تم تعديل الحافز");
    } catch (err) {
      console.error("Update bonus error:", err);
      toast.error(err || "حصل خطأ أثناء تعديل الحافز");
    } finally {
      setIsUpdatingBonus(false);
    }
  };

  const handleAddBranchDailyTarget = async () => {
    if (isAddingBranchDailyTarget) return;
    if (!writeBranchId || writeBranchId === "all" || writeBranchId === "__all_assigned__") {
      return toast.error("اختر فرعًا محددًا أولًا");
    }
    if (!branchDailyTargetAmount) return toast.error("أدخل مبلغ البونص اليومي للفرع");
    if (!Number.isFinite(Number(branchDailyTargetAmount)) || Number(branchDailyTargetAmount) <= 0) {
      return toast.error("أدخل مبلغًا صحيحًا");
    }
    if (!isValidBusinessDate(branchDailyTargetBusinessDate)) {
      return toast.error("اختر تاريخ عملية صحيحًا، ولا يمكن اختيار تاريخ مستقبلي");
    }

    try {
      setIsAddingBranchDailyTarget(true);
      await createBranchDailyTargetService({
        amount: Number(branchDailyTargetAmount),
        note: branchDailyTargetNote,
        branchId: writeBranchId,
        businessDate: branchDailyTargetBusinessDate,
      });
      setBranchDailyTargetAmount("");
      setBranchDailyTargetNote("");
      setBranchDailyTargetBusinessDate(getTodayBusinessDate());
      toast.success("تم تسجيل بونص الفرع اليومي");
    } catch (error) {
      console.error("Create branch daily bonus error:", error);
      toast.error(error || "حدث خطأ أثناء تسجيل بونص الفرع اليومي");
    } finally {
      setIsAddingBranchDailyTarget(false);
    }
  };

  const handleUpdateBranchDailyTarget = async () => {
    if (!editingBranchDailyTarget || isUpdatingBranchDailyTarget) return;
    if (!Number.isFinite(Number(editBranchDailyTargetAmount)) || Number(editBranchDailyTargetAmount) <= 0) {
      return toast.error("أدخل مبلغًا صحيحًا");
    }
    if (!isValidBusinessDate(editBranchDailyTargetBusinessDate)) {
      return toast.error("اختر تاريخ عملية صحيحًا، ولا يمكن اختيار تاريخ مستقبلي");
    }

    try {
      setIsUpdatingBranchDailyTarget(true);
      await updateBranchDailyTargetService({
        id: editingBranchDailyTarget.id,
        amount: Number(editBranchDailyTargetAmount),
        note: editBranchDailyTargetNote,
        businessDate: editBranchDailyTargetBusinessDate,
      });
      setEditingBranchDailyTarget(null);
      setEditBranchDailyTargetAmount("");
      setEditBranchDailyTargetNote("");
      setEditBranchDailyTargetBusinessDate("");
      toast.success("تم تعديل بونص الفرع اليومي");
    } catch (error) {
      console.error("Update branch daily bonus error:", error);
      toast.error(error || "حدث خطأ أثناء تعديل بونص الفرع اليومي");
    } finally {
      setIsUpdatingBranchDailyTarget(false);
    }
  };

  const employeeBonuses = useMemo(() => bonuses, [bonuses]);

  const handleDeleteBonus = async (record) => {
    if (!record?.id || deletingBonusId) return;
    if (!localizedConfirm(t("expenses.confirmCancelBonus"))) return;
    const reason = localizedPrompt(t("expenses.cancellationReasonPrompt"), "");
    if (reason === null) return;

    try {
      setDeletingBonusId(record.id);
      await cancelBonusService({ id: record.id, reason: reason.trim() });
      toast.success(t("expenses.bonusCancelled"));
    } catch (error) {
      console.error("Cancel employee bonus error:", error);
      toast.error(error || t("common.error"));
    } finally {
      setDeletingBonusId(null);
    }
  };

  const handleDeleteBranchDailyTarget = async (record) => {
    if (!record?.id || deletingBranchDailyTargetId) return;
    if (!localizedConfirm(t("expenses.confirmCancelBranchDailyBonus"))) return;
    const reason = localizedPrompt(t("expenses.cancellationReasonPrompt"), "");
    if (reason === null) return;

    try {
      setDeletingBranchDailyTargetId(record.id);
      await cancelBranchDailyTargetService({ id: record.id, reason: reason.trim() });
      toast.success(t("expenses.branchDailyBonusCancelled"));
    } catch (error) {
      console.error("Cancel branch daily bonus error:", error);
      toast.error(error || t("common.error"));
    } finally {
      setDeletingBranchDailyTargetId(null);
    }
  };



  const getFilteredBonuses = ({ selectedEmployee, fromDate, toDate }) => {
    return employeeBonuses.filter((bonus) => {
      const employeeOk = selectedEmployee === "all" || bonus.employeeId === selectedEmployee;
      return employeeOk && matchesBusinessDateRange(bonus, fromDate, toDate);
    });
  };

  const getFilteredBranchDailyTargets = ({ fromDate, toDate }) => (
    branchDailyTargets
      .filter((target) => matchesBusinessDateRange(target, fromDate, toDate))
      .sort((a, b) => getRecordBusinessDate(b).localeCompare(getRecordBusinessDate(a)))
  );

  return {
    bonuses,
    loadingBonuses,
    bonusesError,
    employeeBonuses,
    branchDailyTargets,
    loadingBranchDailyTargets,
    branchDailyTargetsError,
    branchEmployees,
    editBranchEmployees,
    selectedBonusEmployee,
    setSelectedBonusEmployee,
    bonusAmount,
    setBonusAmount,
    bonusNote,
    setBonusNote,
    businessDate,
    setBusinessDate,
    editingBonus,
    setEditingBonus,
    editEmployeeData,
    setEditEmployeeData,
    editAmount,
    setEditAmount,
    editNote,
    setEditNote,
    editBusinessDate,
    setEditBusinessDate,
    isAddingBonus,
    isUpdatingBonus,
    deletingBonusId,
    handleAddBonus,
    handleUpdateBonus,
    handleDeleteBonus,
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
    deletingBranchDailyTargetId,
    handleUpdateBranchDailyTarget,
    handleDeleteBranchDailyTarget,
  };
}
