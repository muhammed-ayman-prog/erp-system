import LoanStats from "../components/LoanStats";
import LoanForm from "../forms/LoanForm";
import LoansTable from "../tables/LoansTable";

export default function LoansSection(props) {
  return (
    <>
      <LoanStats employeeLoans={props.employeeLoans} formatMoney={props.formatMoney} />

      <LoanForm
        branchEmployees={props.branchEmployees}
        selectedLoanEmployee={props.selectedLoanEmployee}
        setSelectedLoanEmployee={props.setSelectedLoanEmployee}
        loanAmount={props.loanAmount}
        setLoanAmount={props.setLoanAmount}
        loanNote={props.loanNote}
        setLoanNote={props.setLoanNote}
        businessDate={props.businessDate}
        setBusinessDate={props.setBusinessDate}
        loading={props.isAddingLoan}
        onSubmit={props.handleAddLoan}
      />

      <LoansTable
        employeeLoans={props.employeeLoans}
        branches={props.branches}
        sortItems={props.sortItems}
        tableSort={props.tableSort}
        handleTableSort={props.handleTableSort}
        formatMoney={props.formatMoney}
        setEditingLoan={props.setEditingLoan}
        setEditEmployeeData={props.setEditEmployeeData}
        setEditAmount={props.setEditAmount}
        setEditNote={props.setEditNote}
        onDeleteLoan={props.handleDeleteLoan}
        deletingLoanId={props.deletingLoanId}
        isRecordDayOpen={props.isRecordDayOpen}
      />
    </>
  );
}
