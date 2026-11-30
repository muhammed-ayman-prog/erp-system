import AppFormDialog from "../../../components/ui/AppFormDialog";
import AppInput from "../../../components/ui/AppInput";
import { useTranslate } from "../../../useTranslate";
import { getTodayBusinessDate } from "../../../utils/businessDay";

export default function EditBranchDailyTargetDialog({
  open,
  onClose,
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

  return (
    <AppFormDialog
      open={open}
      onClose={onClose}
      title={t("expenses.editBranchDailyTarget")}
      onSubmit={onSubmit}
      loading={loading}
    >
      <div>
        <label style={fieldLabelStyle}>{t("common.amount")}</label>
        <AppInput
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          placeholder={t("expenses.enterAmount")}
        />
      </div>

      <div style={{ height: 12 }} />
      <div>
        <label style={fieldLabelStyle}>{t("expenses.operationDate")}</label>
        <AppInput
          type="date"
          value={businessDate || ""}
          max={todayDate}
          onChange={(event) => {
            const value = event.target.value;
            if (!value || value <= todayDate) setBusinessDate(value);
          }}
        />
      </div>

      <div style={{ height: 12 }} />
      <div>
        <label style={fieldLabelStyle}>{t("common.note")}</label>
        <AppInput
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t("expenses.note")}
        />
      </div>
    </AppFormDialog>
  );
}

const fieldLabelStyle = {
  display: "block",
  marginBottom: 7,
  color: "var(--aps-text-secondary)",
  fontSize: 13,
  fontWeight: 600,
};
