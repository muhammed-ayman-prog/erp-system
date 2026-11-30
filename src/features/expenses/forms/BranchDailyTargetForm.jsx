import AppButton from "../../../components/ui/AppButton";
import AppCard from "../../../components/ui/AppCard";
import AppInput from "../../../components/ui/AppInput";
import { useTranslate } from "../../../useTranslate";
import { getTodayBusinessDate } from "../../../utils/businessDay";

export default function BranchDailyTargetForm({
  branchId,
  branchName,
  amount,
  setAmount,
  note,
  setNote,
  businessDate,
  setBusinessDate,
  loading,
  onSubmit,
}) {
  const { t } = useTranslate();
  const todayDate = getTodayBusinessDate();
  const hasBranch = Boolean(branchId && !["all", "__all_assigned__"].includes(branchId));

  return (
    <AppCard padding="lg" style={{ marginTop: 20 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <div>
          <h3 style={{ margin: 0 }}>{t("expenses.branchDailyTarget")}</h3>
          <p style={{ margin: "6px 0 0", color: "var(--aps-text-secondary)", fontSize: 13 }}>
            {t("expenses.branchDailyTargetDescription")}
          </p>
        </div>
        <div style={{ padding: "7px 12px", borderRadius: 10, background: "var(--aps-surface-soft)", color: "var(--aps-text)", fontSize: 13, fontWeight: 700 }}>
          {t("common.branch")}: {hasBranch ? (branchName || branchId) : t("topbar.selectBranchForOperation")}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14, alignItems: "end" }}>
        <div>
          <label style={fieldLabelStyle}>{t("common.amount")}</label>
          <AppInput
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            disabled={!hasBranch}
            onChange={(event) => setAmount(event.target.value)}
            placeholder={t("expenses.enterAmount")}
          />
        </div>

        <div>
          <label style={fieldLabelStyle}>{t("expenses.operationDate")}</label>
          <AppInput
            type="date"
            value={businessDate}
            max={todayDate}
            disabled={!hasBranch}
            onChange={(event) => {
              const value = event.target.value;
              if (!value || value <= todayDate) setBusinessDate(value);
            }}
          />
        </div>

        <div>
          <label style={fieldLabelStyle}>{t("common.note")}</label>
          <AppInput
            value={note}
            disabled={!hasBranch}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t("expenses.note")}
          />
        </div>

        <AppButton
          fullWidth
          disabled={!hasBranch || !amount}
          loading={loading}
          onClick={onSubmit}
        >
          {t("expenses.addBranchDailyTarget")}
        </AppButton>
      </div>
    </AppCard>
  );
}

const fieldLabelStyle = {
  display: "block",
  marginBottom: 7,
  color: "var(--aps-text-secondary)",
  fontSize: 13,
  fontWeight: 600,
};
