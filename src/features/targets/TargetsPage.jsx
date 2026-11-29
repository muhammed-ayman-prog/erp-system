import { createElement, useEffect, useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  Building2,
  CalendarDays,
  Eye,
  Medal,
  Save,
  Target,
  Users,
  UserRound,
} from "lucide-react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../../firebaseDb";
import { useAuth } from "../../store/useAuth";
import { useApp } from "../../store/useApp";
import { useTranslate } from "../../useTranslate";
import { getEffectiveBranchId, ALL_ASSIGNED_BRANCHES } from "../../utils/branchAccess";
import { getBranchScopedCollection, getBranchesForUser } from "../../constants/branches";
import { hasPermission } from "../../utils/permissions";
import { PERMISSIONS } from "../../constants/permissions";
import AppPageHeader from "../../components/ui/AppPageHeader";
import AppButton from "../../components/ui/AppButton";
import TargetEditorModal from "./components/TargetEditorModal";
import { saveMonthlyTarget } from "./services/targetsService";
import { calculateTargetPerformance } from "./utils/targetPerformance";
import "./targets.css";

function getCurrentCairoMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
}

function numberFormat(value, lang) {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function percentFormat(value, lang) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return `${new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  }).format(Number(value))}%`;
}

function dedupeRows(snapshots) {
  const rows = new Map();
  snapshots.forEach((snapshot) => {
    snapshot.docs.forEach((document) => rows.set(document.id, { id: document.id, ...document.data() }));
  });
  return [...rows.values()];
}

async function getEmployeeScopedRows(collectionName, assignments) {
  const uniqueAssignments = [...new Map(
    assignments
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

function AchievementCell({ value, lang }) {
  if (value === null || value === undefined) return <span className="aps-target-no-target">—</span>;
  const width = Math.min(100, Math.max(0, Number(value)));
  const stateClass = value >= 100 ? "is-complete" : value < 60 ? "is-low" : "";
  return (
    <div className="aps-target-progress-cell">
      <div className="aps-target-progress-label"><span>{percentFormat(value, lang)}</span></div>
      <div className="aps-target-progress-track" aria-label={percentFormat(value, lang)}>
        <div className={`aps-target-progress-fill ${stateClass}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function PerformanceStatus({ row, isArabic }) {
  const hasTarget = Number(row.targetAmount || 0) > 0;
  if (!hasTarget) return <span className="aps-target-status is-unconfigured">{isArabic ? "لم يتم الضبط" : "Not set"}</span>;
  if (Number(row.actualAmount || 0) <= 0) return <span className="aps-target-status is-pending">{isArabic ? "لم يبدأ التحقيق" : "Not started"}</span>;
  if (Number(row.amountAchievement) >= 100) return <span className="aps-target-status is-complete">{isArabic ? "تم تحقيق التارجت" : "Target achieved"}</span>;
  if (Number(row.amountAchievement) >= 60) return <span className="aps-target-status is-on-track">{isArabic ? "على المسار" : "On track"}</span>;
  return <span className="aps-target-status is-attention">{isArabic ? "يحتاج متابعة" : "Needs attention"}</span>;
}

function RankingTable({ rows, type, lang, isArabic, canManage, onEdit, labels, personal = false }) {
  const isBranches = type === "branches";
  const noRows = isArabic ? "لا توجد بيانات لهذا الشهر أو النطاق المحدد." : "No data for this month or scope.";
  if (!rows.length) {
    return (
      <div className="aps-target-empty">
        <span className="aps-target-empty-icon"><Medal size={22} /></span>
        <strong>{noRows}</strong>
      </div>
    );
  }
  return (
    <div className="aps-target-ranking-wrap">
      <table className="aps-target-ranking">
        <thead>
          <tr>
            <th>{labels.rank}</th>
            <th>{isBranches ? labels.branch : labels.employee}</th>
            {!isBranches && !personal && <th>{labels.branch}</th>}
            <th>{labels.actualAmount} / {labels.targetAmount}</th>
            <th>{labels.amountAchievement}</th>
            <th>{labels.actualUnits}</th>
            <th>{labels.status}</th>
            {canManage && isBranches && <th>{labels.actions}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id || row.key}>
              <td>
                <span className={`aps-target-rank${index < 3 && row.amountAchievement !== null ? ` is-top-${index + 1}` : ""}`}>
                  {row.amountAchievement === null ? "—" : numberFormat(index + 1, lang)}
                </span>
              </td>
              <td>
                <div className="aps-target-primary-cell">
                  <strong>{row.name}</strong>
                  {!isBranches && !personal && <small>{isArabic ? "سيلز" : "Sales"}</small>}
                  {personal && <small>{isArabic ? "أداؤك الشخصي" : "Your personal performance"}</small>}
                </div>
              </td>
              {!isBranches && !personal && <td><span className="aps-target-branch-cell">{row.branchName}</span></td>}
              <td>
                <div className="aps-target-primary-cell">
                  <strong>{numberFormat(row.actualAmount, lang)} {labels.currency}</strong>
                  <small>{labels.target}: {row.targetAmount > 0 ? `${numberFormat(row.targetAmount, lang)} ${labels.currency}` : "—"}</small>
                </div>
              </td>
              <td><AchievementCell value={row.amountAchievement} lang={lang} /></td>
              <td>
                <div className="aps-target-primary-cell">
                  <strong>{numberFormat(row.actualUnits, lang)}</strong>
                  <small>{labels.piecesInfo}</small>
                </div>
              </td>
              <td><PerformanceStatus row={row} isArabic={isArabic} /></td>
              {canManage && isBranches && (
                <td className="aps-target-action-cell">
                  <AppButton size="sm" variant="outlinePrimary" onClick={() => onEdit(row)}>{labels.manage}</AppButton>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function TargetsPage() {
  const { user } = useAuth();
  const { selectedBranch } = useApp();
  const { lang } = useTranslate();
  const isArabic = lang === "ar";
  const label = useMemo(() => (ar, en) => (isArabic ? ar : en), [isArabic]);
  const isSales = user?.role === "sales";
  const canManage = hasPermission(user, PERMISSIONS.TARGETS_MANAGE);
  const isSupervisor = user?.role === "supervisor";
  const effectiveBranch = getEffectiveBranchId(user, selectedBranch);

  const [month, setMonth] = useState(getCurrentCairoMonth);
  const [tab, setTab] = useState(isSales ? "my" : "branches");
  const [branches, setBranches] = useState([]);
  const [sales, setSales] = useState([]);
  const [returns, setReturns] = useState([]);
  const [allTargets, setAllTargets] = useState([]);
  const [allEmployeeTargets, setAllEmployeeTargets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [targetsLoading, setTargetsLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingBranch, setEditingBranch] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [employeeLinkMissing, setEmployeeLinkMissing] = useState(false);

  const employeeAssignments = useMemo(() => (
    (Array.isArray(user?.employeeAssignments) ? user.employeeAssignments : [])
      .filter((entry) => entry?.branchId && entry?.employeeId)
  ), [user]);

  const labels = useMemo(() => ({
    rank: label("الترتيب", "Rank"),
    branch: label("الفرع", "Branch"),
    employee: label("السيلز", "Salesperson"),
    actualAmount: label("المبيعات الفعلية", "Actual sales"),
    targetAmount: label("تارجت المبيعات", "Sales target"),
    amountAchievement: label("تحقيق القيمة", "Value achievement"),
    actualUnits: label("عدد القطع المباعة", "Pieces sold"),
    piecesInfo: label("كمية فعلية", "Actual quantity"),
    status: label("حالة الأداء", "Performance status"),
    actions: label("الإجراء", "Action"),
    currency: label("جنيه", "EGP"),
    target: label("المستهدف", "Target"),
    manage: label("إدارة التارجت", "Manage targets"),
  }), [label]);

  // Load only data inside the authenticated role's permitted scope.
  useEffect(() => {
    let active = true;
    const loadBaseData = async () => {
      setLoading(true);
      setError("");
      setEmployeeLinkMissing(false);
      try {
        if (!user) throw new Error("No authenticated user");

        if (isSales) {
          if (!employeeAssignments.length) {
            if (active) {
              setEmployeeLinkMissing(true);
              setBranches([]);
              setSales([]);
              setReturns([]);
            }
            return;
          }
          const assignedBranchIds = [...new Set(employeeAssignments.map((entry) => entry.branchId))];
          const [allBranchRows, salesRows, returnRows] = await Promise.all([
            getBranchesForUser(user),
            getEmployeeScopedRows("sales", employeeAssignments),
            getEmployeeScopedRows("returns", employeeAssignments),
          ]);
          const scopedBranches = allBranchRows
            .filter((branch) => assignedBranchIds.includes(branch.id))
            .map((branch) => ({
              ...branch,
              employees: (branch.employees || []).filter((employee) => employeeAssignments.some(
                (assignment) => assignment.branchId === branch.id && assignment.employeeId === employee.id
              )),
            }));
          if (active) {
            setBranches(scopedBranches);
            setSales(salesRows);
            setReturns(returnRows);
          }
        } else {
          if (!effectiveBranch) {
            if (active) {
              setBranches([]);
              setSales([]);
              setReturns([]);
            }
            return;
          }
          const [branchRows, salesRows, returnRows] = await Promise.all([
            getBranchesForUser(user),
            getBranchScopedCollection({ collectionRef: collection(db, "sales"), user, selectedBranch: effectiveBranch }),
            getBranchScopedCollection({ collectionRef: collection(db, "returns"), user, selectedBranch: effectiveBranch }),
          ]);
          const visibleBranches = branchRows.filter((branch) => (
            effectiveBranch === "all" || effectiveBranch === ALL_ASSIGNED_BRANCHES || branch.id === effectiveBranch
          ));
          if (active) {
            setBranches(visibleBranches);
            setSales(salesRows);
            setReturns(returnRows);
          }
        }
      } catch (loadError) {
        console.error("Targets: failed to load scoped performance data", loadError);
        if (active) setError(label(
          "تعذر تحميل بيانات الأداء ضمن صلاحيات حسابك. راجع صلاحيات Firestore وربط حساب السيلز بموظف الفرع.",
          "Could not load performance data for this account scope. Check Firestore rules and the sales-account employee link."
        ));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadBaseData();
    return () => { active = false; };
  }, [user, employeeAssignments, effectiveBranch, isSales, label]);

  // Load branch and employee targets separately. A sales login never reads
  // branch target documents or teammate target documents.
  useEffect(() => {
    let active = true;
    const loadTargets = async () => {
      setTargetsLoading(true);
      try {
        if (!user) {
          if (active) {
            setAllTargets([]);
            setAllEmployeeTargets([]);
          }
          return;
        }

        if (isSales) {
          if (!employeeAssignments.length) {
            if (active) {
              setAllTargets([]);
              setAllEmployeeTargets([]);
            }
            return;
          }
          const employeeTargetRows = await getEmployeeScopedRows("monthlyEmployeeTargets", employeeAssignments);
          if (active) {
            setAllTargets([]);
            setAllEmployeeTargets(employeeTargetRows);
          }
          return;
        }

        if (!effectiveBranch) {
          if (active) {
            setAllTargets([]);
            setAllEmployeeTargets([]);
          }
          return;
        }

        const [branchTargetRows, employeeTargetRows] = await Promise.all([
          getBranchScopedCollection({ collectionRef: collection(db, "monthlyTargets"), user, selectedBranch: effectiveBranch }),
          getBranchScopedCollection({ collectionRef: collection(db, "monthlyEmployeeTargets"), user, selectedBranch: effectiveBranch }),
        ]);

        // Loading the page must never mutate production target documents.
        // Legacy embedded employee targets are migrated only by the explicit,
        // owner-approved maintenance script in scripts/.
        if (active) {
          setAllTargets(branchTargetRows);
          setAllEmployeeTargets(employeeTargetRows);
        }
      } catch (loadError) {
        console.error("Targets: failed to load target documents", loadError);
        if (active) setError(label(
          "تعذر تحميل التارجت. تأكد من نشر قواعد monthlyTargets و monthlyEmployeeTargets.",
          "Could not load targets. Make sure monthlyTargets and monthlyEmployeeTargets rules are deployed."
        ));
      } finally {
        if (active) setTargetsLoading(false);
      }
    };
    loadTargets();
    return () => { active = false; };
  }, [user, employeeAssignments, effectiveBranch, isSales, isSupervisor, label]);

  const monthTargets = useMemo(
    () => allTargets.filter((target) => target.month === month),
    [allTargets, month]
  );
  const monthEmployeeTargets = useMemo(
    () => allEmployeeTargets.filter((target) => target.month === month),
    [allEmployeeTargets, month]
  );

  const targetsWithEmployeeRows = useMemo(() => monthTargets.map((target) => {
    const separateRows = monthEmployeeTargets.filter((employee) => employee.branchId === target.branchId);
    return {
      ...target,
      salesTargets: separateRows.length ? separateRows : (target.salesTargets || []),
    };
  }), [monthTargets, monthEmployeeTargets]);

  const targetByBranch = useMemo(
    () => Object.fromEntries(targetsWithEmployeeRows.map((target) => [target.branchId, target])),
    [targetsWithEmployeeRows]
  );

  const { branchRows, employeeRows: allEmployeeRows } = useMemo(() => calculateTargetPerformance({
    branches,
    sales,
    returns,
    targets: targetsWithEmployeeRows,
    employeeTargets: monthEmployeeTargets,
    month,
  }), [branches, sales, returns, targetsWithEmployeeRows, monthEmployeeTargets, month]);

  const employeeRows = useMemo(() => {
    if (!isSales) return allEmployeeRows;
    const assignedKeys = new Set(employeeAssignments.map((entry) => `${entry.branchId}::${entry.employeeId}`));
    return allEmployeeRows.filter((row) => assignedKeys.has(`${row.branchId}::${row.employeeId}`));
  }, [allEmployeeRows, isSales, employeeAssignments]);

  const summary = useMemo(() => {
    const rows = isSales ? employeeRows : branchRows;
    const targetAmount = rows.reduce((sum, row) => sum + Number(row.targetAmount || 0), 0);
    const actualAmount = rows.reduce((sum, row) => sum + Number(row.actualAmount || 0), 0);
    const actualUnits = rows.reduce((sum, row) => sum + Number(row.actualUnits || 0), 0);
    return {
      targetAmount,
      actualAmount,
      actualUnits,
      amountAchievement: targetAmount > 0 ? (actualAmount / targetAmount) * 100 : null,
    };
  }, [branchRows, employeeRows, isSales]);

  const monthLabel = useMemo(() => {
    const parsed = new Date(`${month}-15T12:00:00`);
    return new Intl.DateTimeFormat(isArabic ? "ar-EG" : "en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "Africa/Cairo",
    }).format(parsed);
  }, [month, isArabic]);

  const handleSave = async (values) => {
    if (!editingBranch || !canManage || saving) return;
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const saved = await saveMonthlyTarget({
        month,
        branch: editingBranch,
        branchTarget: values.branchTarget,
        salesTargets: values.salesTargets,
        user,
      });
      setAllTargets((current) => [
        ...current.filter((target) => target.id !== saved.id),
        { ...saved, salesTargets: undefined },
      ]);
      setAllEmployeeTargets((current) => {
        const savedIds = new Set((saved.employeeTargets || []).map((target) => target.id));
        return [...current.filter((target) => !savedIds.has(target.id)), ...(saved.employeeTargets || [])];
      });
      setEditingBranch(null);
      setNotice(label("تم حفظ التارجت بنجاح.", "Targets saved successfully."));
    } catch (saveError) {
      console.error("Targets: save failed", saveError);
      setError(label(
        "فشل حفظ التارجت. تأكد من أن دورك Owner أو Supervisor وأن الفرع ضمن نطاقك.",
        "Could not save targets. Make sure you are an Owner or Supervisor and the branch is in your assigned scope."
      ));
    } finally {
      setSaving(false);
    }
  };

  const configuredBranches = monthTargets.length;
  const roleSubtitle = isSales
    ? label("تابع تارجتك ومبيعاتك وعدد القطع التي بعتها فقط. لا يمكنك تعديل أي مستهدف.", "View only your own target, sales and pieces sold. You cannot edit targets.")
    : user?.role === "branch_manager"
      ? label("تابع تارجت وأداء فرعك وموظفي المبيعات التابعين له فقط.", "View targets and performance for your branch and its sales team only.")
      : isSupervisor
        ? label("تابع وأدر تارجت وأداء الفروع وفرق المبيعات المسندة إليك فقط.", "View and manage targets and performance for your assigned branches and teams only.")
        : label("إدارة جميع مستهدفات الفروع والسيلز ومتابعة الأداء على مستوى الشركة.", "Manage all branch and salesperson targets and company-wide performance.");

  const pageActions = canManage
    ? <span className="aps-target-readonly"><Award size={15} />{label("إدارة التارجت ضمن نطاقك", "Target management in your scope")}</span>
    : <span className="aps-target-readonly"><Eye size={15} />{isSales ? label("عرض شخصي فقط", "Personal view only") : label("مشاهدة فقط", "View only")}</span>;

  const visibleTabs = isSales
    ? [{ id: "my", title: label("أدائي", "My performance"), icon: UserRound }]
    : [
      { id: "branches", title: label("ترتيب الفروع", "Branch ranking"), icon: Building2 },
      { id: "employees", title: label("ترتيب السيلز", "Sales ranking"), icon: Users },
      ...(canManage ? [{ id: "manage", title: label("إدارة التارجت", "Manage targets"), icon: Save }] : []),
    ];

  useEffect(() => {
    if (isSales && tab !== "my") setTab("my");
    if (!isSales && tab === "my") setTab("branches");
    if (!canManage && tab === "manage") setTab("branches");
  }, [isSales, canManage, tab]);

  return (
    <div className="aps-target-page" dir={isArabic ? "rtl" : "ltr"}>
      <AppPageHeader
        title={isSales ? label("أدائي وتارجتي", "My Performance & Target") : label("التارجت والأداء", "Targets & Performance")}
        subtitle={roleSubtitle}
        icon={<Target size={22} />}
        actions={pageActions}
      />

      <div className="aps-target-toolbar">
        <label className="aps-target-month-control">
          <span><CalendarDays size={14} style={{ verticalAlign: "-2px", marginInlineEnd: 5 }} />{label("الشهر", "Month")}</span>
          <input type="month" value={month} onChange={(event) => setMonth(event.target.value || getCurrentCairoMonth())} />
        </label>
        <span className="aps-target-readonly">
          <Building2 size={15} />
          {isSales
            ? label(`${branches.length} فرع مرتبط بحسابك`, `${branches.length} branch(es) linked to your account`)
            : label(`${branches.length} فروع ضمن نطاق العرض`, `${branches.length} branches in your scope`)}
        </span>
      </div>

      {notice && <div className="aps-target-notice is-success" role="status">{notice}</div>}
      {error && <div className="aps-target-notice is-error" role="alert">{error}</div>}

      {employeeLinkMissing && (
        <div className="aps-target-notice is-error" role="alert">
          {label(
            "حسابك غير مربوط بموظف مبيعات في صفحة المستخدمين. اطلب من مسؤول النظام ربط حسابك بموظفك المسجل في الفرع حتى تظهر بياناتك الشخصية.",
            "Your login is not linked to a POS salesperson. Ask the system administrator to link your account to your employee record in Users so your personal performance can appear."
          )}
        </div>
      )}

      <div className="aps-target-stats">
        <div className="aps-target-stat">
          <span>{isSales ? label("مبيعاتي المحققة", "My actual sales") : label("إجمالي مبيعات الفروع", "Total branch sales")}</span>
          <strong>{numberFormat(summary.actualAmount, lang)} <small>{labels.currency}</small></strong>
          <em>{label("صافي المبيعات بعد مرتجعات الشهر", "Net sales after refunds in this month")}</em>
        </div>
        <div className="aps-target-stat">
          <span>{isSales ? label("تارجتي الشهري", "My monthly target") : label("إجمالي تارجت الفروع", "Total branch target")}</span>
          <strong>{numberFormat(summary.targetAmount, lang)} <small>{labels.currency}</small></strong>
          <em>{label("المستهدف المالي للشهر المحدد", "Monthly sales value target")}</em>
        </div>
        <div className="aps-target-stat is-highlight">
          <span>{label("نسبة تحقيق التارجت", "Target achievement")}</span>
          <strong>{percentFormat(summary.amountAchievement, lang)}</strong>
          <div className="aps-target-stat-progress"><i style={{ width: `${Math.min(100, Math.max(0, summary.amountAchievement || 0))}%` }} /></div>
          <em>{numberFormat(summary.actualAmount, lang)} / {numberFormat(summary.targetAmount, lang)} {labels.currency}</em>
        </div>
        <div className="aps-target-stat is-highlight">
          <span>{isSales ? label("عدد القطع التي بعتها", "Pieces I sold") : label("إجمالي القطع المباعة", "Total pieces sold")}</span>
          <strong>{numberFormat(summary.actualUnits, lang)} <small>{label("قطعة", "pcs")}</small></strong>
          <em>{label("عدد فعلي فقط بدون تارجت للقطع", "Actual count only; no piece target")}</em>
        </div>
      </div>

      <div className="aps-target-tabs" role="tablist" aria-label={label("تقارير التارجت", "Target reports")}>
        {visibleTabs.map(({ id, title, icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`aps-target-tab${tab === id ? " active" : ""}`} onClick={() => setTab(id)}>
            {createElement(icon, { size: 15, style: { verticalAlign: "-3px", marginInlineEnd: 6 } })}{title}
          </button>
        ))}
      </div>

      {loading || targetsLoading ? (
        <div className="aps-target-empty">{label("جاري تحميل بيانات الأداء والتارجت...", "Loading performance and target data...")}</div>
      ) : isSales ? (
        <section className="aps-target-panel">
          <div className="aps-target-section-heading">
            <div>
              <h2><UserRound size={18} style={{ verticalAlign: "-3px", marginInlineEnd: 7 }} />{label("أدائي الشخصي", "My personal performance")}</h2>
              <p>{label(`نتائج ${monthLabel} · البيانات خاصة بحسابك فقط، والترتيب حسب تحقيق قيمة التارجت.`, `Results for ${monthLabel} · Only your own data is displayed, ranked by sales value target achievement.`)}</p>
            </div>
          </div>
          <RankingTable rows={employeeRows} type="employees" lang={lang} isArabic={isArabic} canManage={false} labels={labels} personal />
        </section>
      ) : tab === "branches" ? (
        <section className="aps-target-panel">
          <div className="aps-target-section-heading">
            <div>
              <h2><Medal size={18} style={{ verticalAlign: "-3px", marginInlineEnd: 7 }} />{label("ترتيب الفروع حسب تحقيق التارجت", "Branches ranked by target achievement")}</h2>
              <p>{label(`نتائج ${monthLabel} · الترتيب حسب نسبة تحقيق تارجت قيمة المبيعات. عدد القطع المباعة معلومة إضافية فقط.`, `Results for ${monthLabel} · Ranked by sales value target achievement. Pieces sold are shown as an additional metric only.`)}</p>
            </div>
          </div>
          <RankingTable rows={branchRows} type="branches" lang={lang} isArabic={isArabic} canManage={canManage} onEdit={(row) => setEditingBranch(branches.find((branch) => branch.id === row.branchId) || null)} labels={labels} />
        </section>
      ) : tab === "employees" ? (
        <section className="aps-target-panel">
          <div className="aps-target-section-heading">
            <div>
              <h2><BarChart3 size={18} style={{ verticalAlign: "-3px", marginInlineEnd: 7 }} />{label("ترتيب السيلز", "Salesperson ranking")}</h2>
              <p>{label("الترتيب حسب نسبة تحقيق تارجت المبيعات بالجنيه. عدد القطع يعرض الكمية المباعة فعليًا فقط، والمرتجع يخصم في شهر حدوثه من السيلز صاحب الفاتورة الأصلية.", "Ranked by sales value target achievement. Pieces show actual quantity only. Refunds are deducted in their occurrence month and attributed to the original invoice salesperson.")}</p>
            </div>
          </div>
          <RankingTable rows={employeeRows} type="employees" lang={lang} isArabic={isArabic} canManage={false} labels={labels} />
        </section>
      ) : (
        <section className="aps-target-panel">
          <div className="aps-target-section-heading">
            <div>
              <h2><Target size={18} style={{ verticalAlign: "-3px", marginInlineEnd: 7 }} />{label("إدارة المستهدفات الشهرية", "Monthly target management")}</h2>
              <p>{label(`تارجت الفرع والسيلز لشهر ${monthLabel}. كل تارجت مستقل عن الآخر.`, `Branch and salesperson targets for ${monthLabel}. Each target is independent.`)}</p>
            </div>
            <span className="aps-target-readonly">{numberFormat(configuredBranches, lang)} {label("إعداد محفوظ", "saved setups")}</span>
          </div>
          <div className="aps-target-ranking-wrap">
            <table className="aps-target-ranking aps-target-management-table">
              <thead>
                <tr>
                  <th>{labels.branch}</th>
                  <th>{labels.targetAmount}</th>
                  <th>{label("إجمالي تارجت فريق المبيعات", "Total sales team target")}</th>
                  <th>{label("عدد أفراد الفريق", "Team members")}</th>
                  <th>{label("الحالة", "Status")}</th>
                  <th>{labels.actions}</th>
                </tr>
              </thead>
              <tbody>
                {branches.map((branch) => {
                  const target = targetByBranch[branch.id];
                  const teamTargets = target?.salesTargets || [];
                  const teamAmount = teamTargets.reduce((sum, employee) => sum + Number(employee.amount || 0), 0);
                  const employeesCount = (branch.employees || []).filter((employee) => employee?.id && employee?.name?.trim()).length;
                  const configured = Number(target?.branchTarget?.amount || 0) > 0 || teamTargets.some((employee) => Number(employee.amount || 0) > 0);
                  return (
                    <tr key={branch.id}>
                      <td><div className="aps-target-primary-cell"><strong>{branch.name}</strong><small>{branch.code || branch.id}</small></div></td>
                      <td>{target?.branchTarget?.amount ? `${numberFormat(target.branchTarget.amount, lang)} ${labels.currency}` : "—"}</td>
                      <td>{teamTargets.length ? `${numberFormat(teamAmount, lang)} ${labels.currency}` : "—"}</td>
                      <td>{numberFormat(employeesCount, lang)}</td>
                      <td><span className={`aps-target-status ${configured ? "is-configured" : "is-unconfigured"}`}>{configured ? label("تم ضبط التارجت", "Configured") : label("لم يتم الضبط", "Not set")}</span></td>
                      <td className="aps-target-action-cell"><AppButton size="sm" variant="outlinePrimary" onClick={() => setEditingBranch(branch)}>{target ? label("تعديل", "Edit") : label("إضافة", "Set target")}</AppButton></td>
                    </tr>
                  );
                })}
                {!branches.length && <tr><td colSpan="6"><div className="aps-target-empty">{label("لا توجد فروع في النطاق الحالي.", "No branches in the current scope.")}</div></td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {editingBranch && canManage && (
        <TargetEditorModal
          key={`${editingBranch.id}-${month}`}
          branch={editingBranch}
          month={month}
          target={targetByBranch[editingBranch.id]}
          isArabic={isArabic}
          saving={saving}
          onClose={() => { if (!saving) setEditingBranch(null); }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
