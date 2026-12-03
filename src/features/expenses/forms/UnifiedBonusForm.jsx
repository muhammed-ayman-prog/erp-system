import { useState } from "react";
import { useTranslate } from "../../../useTranslate";

const fieldStyle = {
  width: "100%",
  minWidth: 0,
  minHeight: 44,
  boxSizing: "border-box",
  border: "1px solid var(--aps-border, #e7dfd5)",
  borderRadius: 10,
  background: "var(--aps-card, #fff)",
  color: "var(--aps-text, #263142)",
  padding: "10px 12px",
  font: "inherit",
  outlineOffset: 2,
};

const labelStyle = {
  display: "grid",
  gap: 7,
  color: "var(--aps-text-secondary, #667085)",
  fontSize: 12,
  fontWeight: 600,
  minWidth: 0,
};

export default function UnifiedBonusForm({
  branchEmployees = [],
  selectedBonusEmployee,
  setSelectedBonusEmployee,
  bonusAmount,
  setBonusAmount,
  bonusNote,
  setBonusNote,
  businessDate,
  setBusinessDate,
  branchName,
  writeBranchId,
  branchDailyTargetAmount,
  setBranchDailyTargetAmount,
  branchDailyTargetNote,
  setBranchDailyTargetNote,
  branchDailyTargetBusinessDate,
  setBranchDailyTargetBusinessDate,
  loading = false,
  onAddEmployeeBonus,
  onAddBranchBonus,
}) {
  const { t, lang } = useTranslate();
  const [bonusType, setBonusType] = useState("employee");
  const isBranchBonus = bonusType === "branch";
  const isRtl = lang === "ar";
  const amount = isBranchBonus ? branchDailyTargetAmount : bonusAmount;
  const setAmount = isBranchBonus ? setBranchDailyTargetAmount : setBonusAmount;
  const note = isBranchBonus ? branchDailyTargetNote : bonusNote;
  const setNote = isBranchBonus ? setBranchDailyTargetNote : setBonusNote;
  const date = isBranchBonus ? branchDailyTargetBusinessDate : businessDate;
  const setDate = isBranchBonus ? setBranchDailyTargetBusinessDate : setBusinessDate;
  const hasBranch = Boolean(writeBranchId && writeBranchId !== "all" && writeBranchId !== "__all_assigned__");
  const hasEmployee = Boolean(selectedBonusEmployee?.id);
  const canSubmit = hasBranch && Number(amount) > 0 && Number.isFinite(Number(amount)) &&
    (!isBranchBonus ? hasEmployee : true) && Boolean(date) && !loading;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    if (isBranchBonus) {
      await onAddBranchBonus?.();
      return;
    }
    await onAddEmployeeBonus?.();
  };

  const modeButtonStyle = (active) => ({
    border: active ? "1px solid var(--aps-primary, #8a3d0b)" : "1px solid var(--aps-border, #e7dfd5)",
    background: active ? "var(--aps-primary-soft, #f8eee5)" : "transparent",
    color: active ? "var(--aps-primary, #8a3d0b)" : "var(--aps-text-secondary, #667085)",
    borderRadius: 9,
    minHeight: 40,
    padding: "8px 12px",
    font: "inherit",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  });

  return (
    <form
      onSubmit={handleSubmit}
      dir={isRtl ? "rtl" : "ltr"}
      style={{
        background: "var(--aps-card, #fff)",
        border: "1px solid var(--aps-border, #e7dfd5)",
        borderRadius: 14,
        padding: 16,
        display: "grid",
        gap: 14,
        boxShadow: "0 2px 8px rgba(30, 25, 20, 0.04)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h3 style={{ margin: 0, color: "var(--aps-text, #263142)", fontSize: 16, fontWeight: 750 }}>
          {t("expenses.addBonus")}
        </h3>
        <span style={{ color: "var(--aps-text-secondary, #667085)", fontSize: 12 }}>
          {t("expenses.bonusType")}
        </span>
      </div>

      <div role="group" aria-label={t("expenses.bonusType")} style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
        <button type="button" aria-pressed={!isBranchBonus} onClick={() => setBonusType("employee")} style={modeButtonStyle(!isBranchBonus)}>
          {t("expenses.employeeBonusType")}
        </button>
        <button type="button" aria-pressed={isBranchBonus} onClick={() => setBonusType("branch")} style={modeButtonStyle(isBranchBonus)}>
          {t("expenses.branchBonusType")}
        </button>
      </div>

      {isBranchBonus ? (
        <div style={{ display: "grid", gap: 6, padding: "10px 12px", borderRadius: 10, background: "var(--aps-surface, #faf8f5)", border: "1px solid var(--aps-border, #eee5db)" }}>
          <span style={{ color: "var(--aps-text-secondary, #667085)", fontSize: 11, fontWeight: 600 }}>{t("expenses.branch")}</span>
          <strong style={{ color: "var(--aps-text, #263142)", fontSize: 13 }}>
            {hasBranch ? branchName || writeBranchId : t("expenses.selectBranchForBonus")}
          </strong>
          <span style={{ color: "var(--aps-text-secondary, #667085)", fontSize: 11, lineHeight: 1.6 }}>
            {t("expenses.branchDailyTargetDescription")}
          </span>
        </div>
      ) : (
        <label style={labelStyle}>
          {t("expenses.selectEmployee")}
          <select
            value={selectedBonusEmployee?.id || ""}
            onChange={(event) => {
              const employee = branchEmployees.find((item) => String(item?.id || "") === event.target.value);
              setSelectedBonusEmployee(employee || null);
            }}
            style={fieldStyle}
            required
          >
            <option value="">{t("expenses.selectEmployee")}</option>
            {branchEmployees.map((employee) => (
              <option key={employee.id} value={employee.id}>{employee.name}</option>
            ))}
          </select>
        </label>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 12 }}>
        <label style={labelStyle}>
          {t("expenses.amount")}
          <input
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder={t("expenses.enterAmount")}
            style={fieldStyle}
            required
          />
        </label>
        <label style={labelStyle}>
          {t("expenses.operationDate")}
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            style={fieldStyle}
            required
          />
        </label>
      </div>

      <label style={labelStyle}>
        {t("expenses.note")}
        <input
          type="text"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t("expenses.note")}
          maxLength={250}
          style={fieldStyle}
        />
      </label>

      <button
        type="submit"
        disabled={!canSubmit}
        style={{
          minHeight: 44,
          width: "100%",
          border: 0,
          borderRadius: 10,
          padding: "10px 16px",
          background: canSubmit ? "var(--aps-primary, #8a3d0b)" : "var(--aps-disabled, #bda18b)",
          color: "#fff",
          font: "inherit",
          fontWeight: 700,
          cursor: canSubmit ? "pointer" : "not-allowed",
          opacity: canSubmit ? 1 : 0.8,
        }}
      >
        {loading ? t("common.loading") : t("expenses.addBonus")}
      </button>
    </form>
  );
}
