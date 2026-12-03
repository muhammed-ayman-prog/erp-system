import ExpenseStats from "../components/ExpenseStats";
import ExpenseForm from "../forms/ExpenseForm";
import ExpensesTable from "../tables/ExpensesTable";

export default function ExpensesSection(props) {
  const {
    totalExpenses,
    topCategory,
    formatMoney,
    branches,
    amount,
    setAmount,
    category,
    setCategory,
    expenseCategories,
    customCategory,
    setCustomCategory,
    note,
    setNote,
    isAddingExpense,
    handleAddExpense,
    tableSort,
    handleTableSort,
    filteredExpenses,
    activeFilteredExpenses = filteredExpenses,
    sortItems,
    setEditingExpense,
    setEditAmount,
    setEditNote,
    setEditCategory,
    handleDeleteExpense,
    deletingExpenseId,
    isRecordDayOpen,
  } = props;

  return (
    <>
      <ExpenseStats
        totalExpenses={totalExpenses}
        topCategory={topCategory}
        totalTransactions={activeFilteredExpenses.length}
        averageExpense={activeFilteredExpenses.length ? totalExpenses / activeFilteredExpenses.length : 0}
        formatMoney={formatMoney}
      />

      <ExpenseForm
        amount={amount}
        setAmount={setAmount}
        category={category}
        setCategory={setCategory}
        expenseCategories={expenseCategories}
        customCategory={customCategory}
        setCustomCategory={setCustomCategory}
        note={note}
        setNote={setNote}
        businessDate={props.businessDate}
        setBusinessDate={props.setBusinessDate}
        loading={isAddingExpense}
        onSubmit={handleAddExpense}
      />

      <ExpensesTable
        tableSort={tableSort}
        handleTableSort={handleTableSort}
        filteredExpenses={filteredExpenses}
        branches={branches}
        sortItems={sortItems}
        formatMoney={formatMoney}
        setEditingExpense={setEditingExpense}
        setEditAmount={setEditAmount}
        setEditNote={setEditNote}
        setEditCategory={setEditCategory}
        setCustomCategory={setCustomCategory}
        onDeleteExpense={handleDeleteExpense}
        deletingExpenseId={deletingExpenseId}
        isRecordDayOpen={isRecordDayOpen}
      />
    </>
  );
}
