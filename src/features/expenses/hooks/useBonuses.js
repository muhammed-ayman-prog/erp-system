import { useState, useEffect, useMemo } from "react";
import {
  collection,
  doc,
  getDoc,
} from "firebase/firestore";

import toast from "react-hot-toast";

import { db } from "../../../firebaseDb";
import { subscribeBranchScopedCollection } from "../../../constants/branches";
import {
  createBonusService,
  updateBonusService,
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
  const [branchEmployees, setBranchEmployees] = useState([]);
  const [editBranchEmployees, setEditBranchEmployees] = useState([]);

  const [selectedBonusEmployee, setSelectedBonusEmployee] = useState(null);

  const [bonusAmount, setBonusAmount] = useState("");
  const [bonusNote, setBonusNote] = useState("");
  const [businessDate, setBusinessDate] = useState(getTodayBusinessDate);

  const [editingBonus, setEditingBonus] = useState(null);
  const [editEmployeeData, setEditEmployeeData] = useState(null);
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editBusinessDate, setEditBusinessDate] = useState("");

  const [isAddingBonus, setIsAddingBonus] = useState(false);
  const [isUpdatingBonus, setIsUpdatingBonus] = useState(false);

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
    setEditBusinessDate(editingBonus ? getRecordBusinessDate(editingBonus) : "");
  }, [editingBonus]);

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
      toast.error(err?.message || "حدث خطأ أثناء إضافة الحافز");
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
      toast.error(err?.message || "حصل خطأ أثناء تعديل الحافز");
    } finally {
      setIsUpdatingBonus(false);
    }
  };

  const employeeBonuses = useMemo(() => bonuses, [bonuses]);

  const getFilteredBonuses = ({ selectedEmployee, fromDate, toDate }) => {
    return employeeBonuses.filter((bonus) => {
      const employeeOk = selectedEmployee === "all" || bonus.employeeId === selectedEmployee;
      return employeeOk && matchesBusinessDateRange(bonus, fromDate, toDate);
    });
  };

  return {
    bonuses,
    loadingBonuses,
    bonusesError,
    employeeBonuses,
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
    handleAddBonus,
    handleUpdateBonus,
    getFilteredBonuses,
  };
}
