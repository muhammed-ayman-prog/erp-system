import BonusStats from "../components/BonusStats";
import BonusForm from "../forms/BonusForm";
import BonusesTable from "../tables/BonusesTable";
import BranchDailyTargetForm from "../forms/BranchDailyTargetForm";
import BranchDailyTargetsTable from "../tables/BranchDailyTargetsTable";
import { useTranslate } from "../../../useTranslate";

export default function BonusSection(props) {
  const { t } = useTranslate();

  return (
    <>
      <BonusStats
        employeeBonuses={props.employeeBonuses}
        formatMoney={props.formatMoney}
      />

      <BonusesTable
        employeeBonuses={props.employeeBonuses}
        branches={props.branches}
        tableSort={props.tableSort}
        handleTableSort={props.handleTableSort}
        sortItems={props.sortItems}
        formatMoney={props.formatMoney}
        setEditingBonus={props.setEditingBonus}
        setEditEmployeeData={props.setEditEmployeeData}
        setEditAmount={props.setEditAmount}
        setEditNote={props.setEditNote}
      />

      <BonusForm
        branchEmployees={props.branchEmployees}
        selectedBonusEmployee={
          props.selectedBonusEmployee
        }
        setSelectedBonusEmployee={
          props.setSelectedBonusEmployee
        }
        bonusAmount={props.bonusAmount}
        setBonusAmount={props.setBonusAmount}
        bonusNote={props.bonusNote}
        setBonusNote={props.setBonusNote}
        businessDate={props.businessDate}
        setBusinessDate={props.setBusinessDate}
        loading={props.isAddingBonus}
        onSubmit={props.handleAddBonus}
      />

      <div style={{ marginTop: 28 }}>
        <h3 style={{ margin: "0 0 12px" }}>{t("expenses.branchDailyTarget")}</h3>
        <BranchDailyTargetsTable
          targets={props.branchDailyTargets}
          branches={props.branches}
          formatMoney={props.formatMoney}
          onEdit={props.onEditBranchDailyTarget}
        />
        <BranchDailyTargetForm
          branchId={props.writeBranchId}
          branchName={props.writeBranchName}
          amount={props.branchDailyTargetAmount}
          setAmount={props.setBranchDailyTargetAmount}
          note={props.branchDailyTargetNote}
          setNote={props.setBranchDailyTargetNote}
          businessDate={props.branchDailyTargetBusinessDate}
          setBusinessDate={props.setBranchDailyTargetBusinessDate}
          loading={props.isAddingBranchDailyTarget}
          onSubmit={props.handleAddBranchDailyTarget}
        />
      </div>
    </>
  );
}