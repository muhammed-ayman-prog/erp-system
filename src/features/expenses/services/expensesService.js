import { httpsCallable } from "firebase/functions";
import { functions } from "../../../firebaseFunctions";

const callFunction = async (name, payload) => {
  const callable = httpsCallable(functions, name);
  const result = await callable(payload);
  return result.data;
};

export const createExpenseService = (payload) => callFunction("createExpense", payload);
export const updateExpenseService = (payload) => callFunction("updateExpense", payload);
export const cancelExpenseService = (payload) => callFunction("cancelExpense", payload);
export const deleteExpenseService = cancelExpenseService;
export const createLoanService = (payload) => callFunction("createLoan", payload);
export const updateLoanService = (payload) => callFunction("updateLoan", payload);
export const cancelLoanService = (payload) => callFunction("cancelLoan", payload);
export const deleteLoanService = cancelLoanService;
export const createBonusService = (payload) => callFunction("createBonus", payload);
export const updateBonusService = (payload) => callFunction("updateBonus", payload);
export const cancelBonusService = (payload) => callFunction("cancelBonus", payload);
export const deleteBonusService = cancelBonusService;
export const createBranchDailyTargetService = (payload) => callFunction("createBranchDailyTarget", payload);
export const updateBranchDailyTargetService = (payload) => callFunction("updateBranchDailyTarget", payload);
export const cancelBranchDailyTargetService = (payload) => callFunction("cancelBranchDailyTarget", payload);
export const deleteBranchDailyTargetService = cancelBranchDailyTargetService;
