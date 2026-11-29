import { httpsCallable } from "firebase/functions";
import { functions } from "../firebaseFunctions";

const createClientAuditLog = httpsCallable(functions, "createClientAuditLog");

export default async function logAction({
  action,
  module,
  entityType = "",
  branchId = "",
  targetId = "",
  targetName = "",
  before = null,
  after = null,
  details = {},
  metadata = {},
}) {
  if (!action || !module) {
    console.warn("Missing log action/module");
    return false;
  }

  try {
    await createClientAuditLog({
      action,
      module,
      entityType,
      branchId,
      targetId,
      targetName,
      before,
      after,
      details,
      metadata,
    });
    return true;
  } catch (error) {
    // Audit logging failures are visible to developers and do not disguise
    // whether the underlying business operation succeeded.
    console.error("Audit log could not be recorded by the server", error);
    return false;
  }
}
