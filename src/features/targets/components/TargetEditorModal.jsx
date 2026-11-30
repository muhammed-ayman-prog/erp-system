import AsyncActionButton from "../../../components/ui/AsyncActionButton";
import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Calculator,
  Info,
  Save,
  Users,
  X,
} from "lucide-react";

function toNonNegativeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

export default function TargetEditorModal({
  branch,
  month,
  target,
  isArabic,
  saving,
  onClose,
  onSave,
}) {
  const label = (ar, en) => (isArabic ? ar : en);
  const [branchAmount, setBranchAmount] = useState(() => String(target?.branchTarget?.amount ?? 0));
  const [employees, setEmployees] = useState(() => {
    const previous = new Map((target?.salesTargets || []).map((item) => [item.employeeId, item]));
    const current = (branch?.employees || [])
      .filter((employee) => employee?.id && employee?.name?.trim())
      .map((employee) => {
        const saved = previous.get(employee.id) || {};
        previous.delete(employee.id);
        return {
          employeeId: employee.id,
          employeeName: employee.name,
          role: employee.role || "seller",
          amount: String(saved.amount ?? 0),
          archived: false,
        };
      });
    previous.forEach((saved) => current.push({
      employeeId: saved.employeeId,
      employeeName: saved.employeeName || "",
      role: saved.role || "seller",
      amount: String(saved.amount ?? 0),
      archived: true,
    }));
    return current;
  });

  const monthLabel = useMemo(() => {
    if (!month) return month;
    return new Intl.DateTimeFormat(isArabic ? "ar-EG" : "en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "Africa/Cairo",
    }).format(new Date(`${month}-15T12:00:00`));
  }, [month, isArabic]);


  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, saving]);

  const updateEmployee = (employeeId, value) => {
    setEmployees((current) => current.map((employee) => (
      employee.employeeId === employeeId ? { ...employee, amount: value } : employee
    )));
  };

  const teamTotalAmount = useMemo(
    () => employees.reduce((total, employee) => total + toNonNegativeNumber(employee.amount), 0),
    [employees]
  );

  const formatNumber = (value, maximumFractionDigits = 0) => new Intl.NumberFormat(
    isArabic ? "ar-EG" : "en-US",
    { maximumFractionDigits }
  ).format(value);

  const submit = () => {
    return onSave({
      branchTarget: {
        amount: toNonNegativeNumber(branchAmount),
      },
      salesTargets: employees.map((employee) => ({
        employeeId: employee.employeeId,
        employeeName: employee.employeeName,
        role: employee.role,
        amount: toNonNegativeNumber(employee.amount),
      })),
    });
  };

  return (
    <div
      className="aps-target-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="aps-target-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="aps-target-editor-title"
        dir={isArabic ? "rtl" : "ltr"}
      >
        <header className="aps-target-modal-header">
          <div className="aps-target-modal-title-group">
            <span className="aps-target-modal-icon"><Calculator size={19} /></span>
            <div>
              <span className="aps-target-eyebrow">{label("إعداد المستهدفات الشهرية", "MONTHLY TARGET SETUP")}</span>
              <h2 id="aps-target-editor-title">{branch?.name}</h2>
              <p>{monthLabel}</p>
            </div>
          </div>
          <button
            type="button"
            className="aps-target-close"
            onClick={onClose}
            disabled={saving}
            aria-label={label("إغلاق", "Close")}
          >
            <X size={19} />
          </button>
        </header>

        <div className="aps-target-modal-body">
          <section className="aps-target-editor-section aps-target-branch-editor">
            <div className="aps-target-editor-heading">
              <span className="aps-target-section-icon"><Building2 size={17} /></span>
              <div>
                <strong>{label("تارجت الفرع", "Branch target")}</strong>
                <small>{label("المستهدف الشهري لقيمة مبيعات الفرع", "Monthly sales value target for the branch")}</small>
              </div>
            </div>

            <label className="aps-target-field">
              <span>{label("قيمة المبيعات", "Sales value")} <small>{label("(جنيه)", "(EGP)")}</small></span>
              <div className="aps-target-input-wrap">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={branchAmount}
                  onChange={(event) => setBranchAmount(event.target.value)}
                  aria-label={label("تارجت قيمة مبيعات الفرع بالجنيه", "Branch sales value target in EGP")}
                />
                <span className="aps-target-input-suffix">{label("جنيه", "EGP")}</span>
              </div>
            </label>
          </section>

          <section className="aps-target-editor-section">
            <div className="aps-target-editor-heading aps-target-team-heading">
              <span className="aps-target-section-icon"><Users size={17} /></span>
              <div>
                <strong>{label("تارجت فريق المبيعات", "Sales team targets")}</strong>
                <small>{label("مستهدف قيمة مستقل لكل موظف في الفرع", "An independent sales value target for each salesperson")}</small>
              </div>
              <span className="aps-target-employee-count">{formatNumber(employees.length)}</span>
            </div>

            {employees.length ? (
              <div className="aps-target-employee-list">
                {employees.map((employee, index) => (
                  <div
                    className={`aps-target-employee-editor${employee.archived ? " is-archived" : ""}`}
                    key={employee.employeeId}
                  >
                    <div className="aps-target-employee-identity">
                      <span className="aps-target-employee-avatar">{(employee.employeeName || "—").trim().charAt(0)}</span>
                      <div className="aps-target-employee-name">
                        <strong>{employee.employeeName}</strong>
                        <small>
                          {employee.archived
                            ? label("موظف غير موجود حاليًا بالفرع · محفوظ تاريخيًا", "Former branch member · historical target retained")
                            : label(`موظف ${formatNumber(index + 1)}`, `Salesperson ${index + 1}`)}
                        </small>
                      </div>
                    </div>

                    <label className="aps-target-field">
                      <span>{label("تارجت المبيعات", "Sales target")} <small>{label("(جنيه)", "(EGP)")}</small></span>
                      <div className="aps-target-input-wrap">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={employee.amount}
                          onChange={(event) => updateEmployee(employee.employeeId, event.target.value)}
                          aria-label={label(`تارجت المبيعات للموظف ${employee.employeeName}`, `${employee.employeeName} sales target`)}
                        />
                        <span className="aps-target-input-suffix">{label("جنيه", "EGP")}</span>
                      </div>
                    </label>
                  </div>
                ))}
              </div>
            ) : (
              <div className="aps-target-empty-inline">
                <Users size={20} />
                <span>{label("لا يوجد موظفون مسجلون في فريق هذا الفرع حتى الآن.", "No employees are currently listed for this branch.")}</span>
              </div>
            )}

            <div className="aps-target-team-total" aria-live="polite">
              <div className="aps-target-team-total-title">
                <Calculator size={16} />
                <strong>{label("إجمالي تارجت فريق المبيعات", "Total sales team targets")}</strong>
              </div>
              <div className="aps-target-team-total-values">
                <div>
                  <span>{label("إجمالي قيمة التارجت", "Combined target value")}</span>
                  <strong>{formatNumber(teamTotalAmount, 2)} <small>{label("جنيه", "EGP")}</small></strong>
                </div>
              </div>
            </div>
          </section>

          <div className="aps-target-editor-note">
            <Info size={17} />
            <p>{label(
              "تارجت الفريق مستقل تمامًا عن تارجت الفرع، ولا يشترط أن يساوي مجموع تارجت الموظفين تارجت الفرع. عدد القطع المباعة سيظهر في ترتيب الأداء كمعلومة فعلية فقط، بدون تحديد تارجت للقطع.",
              "Team targets are fully independent of the branch target. Actual pieces sold will appear as an informational performance metric only; no piece target is set."
            )}</p>
          </div>
        </div>

        <footer className="aps-target-modal-footer">
          <button type="button" className="aps-target-button aps-target-button-secondary" onClick={onClose} disabled={saving}>
            {label("إلغاء", "Cancel")}
          </button>
          <AsyncActionButton type="button" className="aps-target-button aps-target-button-primary" onClick={submit} disabled={saving}>
            <Save size={16} />
            {saving ? label("جارٍ الحفظ...", "Saving...") : label("حفظ التارجت", "Save targets")}
          </AsyncActionButton>
        </footer>
      </section>
    </div>
  );
}
