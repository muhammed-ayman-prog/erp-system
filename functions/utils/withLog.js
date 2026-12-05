const admin = require("firebase-admin");
const { logAction } = require("./log");
const { getCurrentUser } = require("./getCurrentUser");
const { HttpsError } = require("firebase-functions/v2/https");
const { randomUUID } = require("crypto");

async function getBranchName(branchId) {
  if (!branchId) return "";
  const snap = await admin.firestore().collection("branches").doc(branchId).get();
  return snap.exists ? snap.data()?.name || "" : "";
}

function canWriteBranchLog(caller, branchId) {
  if (!caller || caller.status !== "active") return false;
  if (caller.role === "owner") return true;
  const branchIds = Array.isArray(caller.branchIds) ? [...caller.branchIds] : [];
  if (typeof caller.branchId === "string") branchIds.push(caller.branchId);
  return Boolean(branchId && branchIds.includes(branchId));
}

async function writeAuditWithRetry(payload, logId) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await logAction({ ...payload, logId });
      return;
    } catch (error) {
      lastError = error;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 150 * (2 ** attempt)));
      }
    }
  }
  throw lastError;
}

function withLog(config, handler) {
  return async (request) => {
    const auditEventId = randomUUID();
    const auth = request.auth;
    const data = request.data || {};
    const { action, module = "System", severity = "info", skipSuccessLog = false } = config;
    let caller = null;

    if (auth?.uid) {
      try {
        caller = await getCurrentUser(auth.uid);
      } catch (error) {
        // Logging metadata must never prevent the actual handler from applying
        // its own authentication/authorization checks.
        console.error("Unable to load audit actor:", error?.message || error);
      }
    }

    try {
      const result = await handler(request);

      // A successful handler has already applied its own authorization rules.
      // Audit delivery is retried with a stable event ID. It remains best-effort:
      // a logging outage must not report a committed sale or refund as failed.
      if (!skipSuccessLog) {
        try {
          const branchId = typeof result?.branchId === "string" ? result.branchId : "";
          const authorizedScope = caller?.role === "owner"
            ? true
            : Boolean(branchId && canWriteBranchLog(caller, branchId));
          if (caller?.status === "active" && authorizedScope) {
            await writeAuditWithRetry({
              action,
              module,
              severity,
              status: "success",
              performedBy: auth.uid,
              performedByName: caller.name || caller.displayName || caller.email || "",
              branchId,
              branchName: branchId ? await getBranchName(branchId) : "",
              targetId: result?.targetId || null,
              targetName: result?.targetName || "",
              details: result?.logDetails || {},
              metadata: result?.metadata || {},
              before: result?.before || null,
              after: result?.after || null,
            }, auditEventId);
          }
        } catch (logError) {
          console.error("Audit success log failed:", logError?.message || logError);
        }
      }

      return result;
    } catch (error) {
      console.error(error);

      // Do not let an unauthenticated/inactive caller forge audit rows for an
      // arbitrary branch. Only attach a branch when it belongs to the actor.
      try {
        if (caller?.status === "active" && auth?.uid) {
          let branchId = typeof data.branchId === "string" ? data.branchId.trim() : "";
          const authorizedScope = caller.role === "owner"
            ? true
            : Boolean(branchId && canWriteBranchLog(caller, branchId));
          if (authorizedScope) {
            const branchName = branchId ? await getBranchName(branchId) : "";
            await writeAuditWithRetry({
              action,
              module,
              severity: "danger",
              status: "error",
              performedBy: auth.uid,
              performedByName: caller.name || caller.displayName || caller.email || "",
              branchId,
              branchName,
              targetId: data.targetId || data.id || null,
              targetName: typeof data.targetName === "string" ? data.targetName.slice(0, 200) : "",
              details: {
                message: String(error?.message || "Operation failed").slice(0, 1200),
                code: String(error?.code || "unknown").slice(0, 100),
              },
              metadata: {},
              before: null,
              after: null,
            }, auditEventId);
          }
        }
      } catch (logError) {
        console.error("Audit error log failed:", logError?.message || logError);
      }

      if (error instanceof HttpsError) throw error;
      throw new HttpsError("internal", "An unexpected server error occurred");
    }
  };
}

module.exports = { withLog };
