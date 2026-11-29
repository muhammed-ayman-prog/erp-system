import { httpsCallable } from "firebase/functions";
import { functions } from "../../../firebaseFunctions";

const callTransferFunction = async (name, payload = {}) => {
  const callable = httpsCallable(functions, name);
  const result = await callable(payload);
  return result.data;
};

export const getTransferBranches = () =>
  callTransferFunction("getTransferBranches");

export const createTransferRequest = (payload) =>
  callTransferFunction("createTransferRequest", payload);

export const approveTransferRequest = (requestId) =>
  callTransferFunction("approveTransferRequest", { requestId });

export const rejectTransferRequest = (requestId, note = "") =>
  callTransferFunction("rejectTransferRequest", { requestId, note });

export const executeOwnerTransfer = (payload) =>
  callTransferFunction("executeOwnerTransfer", payload);


export const getTransferErrorMessage = (error, t) => {
  const message = String(error?.message || "");
  const normalized = message.toLowerCase();

  if (normalized.includes("not enough stock")) {
    return t("operations.notEnoughStock");
  }
  if (normalized.includes("already been processed")) {
    return t("operations.transferRequestAlreadyProcessed");
  }
  if (normalized.includes("own request")) {
    return t("operations.transferOwnDecisionDenied");
  }
  if (normalized.includes("only the owner can review")) {
    return t("operations.transferOwnerApprovalOnly");
  }
  if (normalized.includes("cannot transfer stock from this branch")) {
    return t("operations.transferBranchAccessDenied");
  }
  if (normalized.includes("source branch is unavailable")) {
    return t("operations.transferSourceUnavailable");
  }
  if (normalized.includes("destination branch is unavailable")) {
    return t("operations.transferDestinationUnavailable");
  }
  if (normalized.includes("product not found or archived")) {
    return t("operations.transferProductUnavailable");
  }
  if (normalized.includes("invalid transfer date")) {
    return t("operations.invalidTransferDate");
  }
  if (normalized.includes("transfer date cannot be in the future")) {
    return t("operations.futureTransferDate");
  }

  return message || t("common.error");
};
