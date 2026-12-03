import BonusStats from "../components/BonusStats";
import UnifiedBonusForm from "../forms/UnifiedBonusForm";
import UnifiedBonusesTable from "../tables/UnifiedBonusesTable";

export default function BonusSection(props) {
  return (
    <>
      <BonusStats
        employeeBonuses={props.employeeBonuses}
        branchDailyBonuses={props.branchDailyTargets}
        formatMoney={props.formatMoney}
      />

      <UnifiedBonusForm
        branchEmployees={props.branchEmployees}
        selectedBonusEmployee={props.selectedBonusEmployee}
        setSelectedBonusEmployee={props.setSelectedBonusEmployee}
        bonusAmount={props.bonusAmount}
        setBonusAmount={props.setBonusAmount}
        bonusNote={props.bonusNote}
        setBonusNote={props.setBonusNote}
        businessDate={props.businessDate}
        setBusinessDate={props.setBusinessDate}
        branchName={props.writeBranchName}
        writeBranchId={props.writeBranchId}
        branchDailyTargetAmount={props.branchDailyTargetAmount}
        setBranchDailyTargetAmount={props.setBranchDailyTargetAmount}
        branchDailyTargetNote={props.branchDailyTargetNote}
        setBranchDailyTargetNote={props.setBranchDailyTargetNote}
        branchDailyTargetBusinessDate={props.branchDailyTargetBusinessDate}
        setBranchDailyTargetBusinessDate={props.setBranchDailyTargetBusinessDate}
        loading={props.isAddingBonus || props.isAddingBranchDailyTarget}
        onAddEmployeeBonus={props.handleAddBonus}
        onAddBranchBonus={props.handleAddBranchDailyTarget}
      />

      <UnifiedBonusesTable
        employeeBonuses={props.employeeBonuses}
        branchDailyBonuses={props.branchDailyTargets}
        branches={props.branches}
        tableSort={props.tableSort}
        handleTableSort={props.handleTableSort}
        formatMoney={props.formatMoney}
        setEditingBonus={props.setEditingBonus}
        setEditEmployeeData={props.setEditEmployeeData}
        setEditAmount={props.setEditAmount}
        setEditNote={props.setEditNote}
        onEditBranchDailyBonus={props.onEditBranchDailyTarget}
        onDeleteEmployeeBonus={props.handleDeleteBonus}
        onDeleteBranchDailyBonus={props.handleDeleteBranchDailyTarget}
        deletingBonusId={props.deletingBonusId}
        deletingBranchDailyBonusId={props.deletingBranchDailyTargetId}
        isRecordDayOpen={props.isRecordDayOpen}
      />
    </>
  );
}
