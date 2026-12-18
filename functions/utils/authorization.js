const { HttpsError } = require("firebase-functions/v2/https");
const { getCurrentUser } = require("./getCurrentUser");

function normalizeRole(role) {
  const normalized = typeof role === "string"
    ? role.trim().toLowerCase().replace(/[\s-]+/g, "_")
    : "";
  return normalized === "manager" ? "branch_manager" : normalized;
}

function normalizeBranchIds(user) {
  const values = Array.isArray(user?.branchIds) ? user.branchIds : [];
  const ids = values.filter((id) => typeof id === "string" && id.trim());
  if (typeof user?.branchId === "string" && user.branchId.trim()) ids.push(user.branchId.trim());
  return [...new Set(ids)];
}

function assertPasswordChangeAllowed(caller, options = {}) {
  if (caller?.passwordResetInProgress === true) {
    throw new HttpsError(
      "failed-precondition",
      "A password reset is still being processed"
    );
  }
  if (caller?.passwordChangeRequired === true && options.allowPasswordChangeRequired !== true) {
    throw new HttpsError(
      "failed-precondition",
      "You must change your temporary password before continuing"
    );
  }
}

function assertPasswordResetSessionFresh(request, caller) {
  const resetAt = caller?.passwordSessionInvalidatedAt;
  if (!resetAt) return;

  const resetAtSeconds = typeof resetAt === "number"
    ? resetAt
    : (Number.isFinite(Number(resetAt.seconds))
      ? Number(resetAt.seconds)
      : (typeof resetAt.toMillis === "function" ? Math.floor(resetAt.toMillis() / 1000) : 0));
  const authTime = Number(request?.auth?.token?.auth_time || 0);

  if (!authTime || (resetAtSeconds > 0 && authTime < resetAtSeconds)) {
    throw new HttpsError(
      "unauthenticated",
      "Your password was reset. Sign in again to continue"
    );
  }
}

function assertRecentAuthentication(request, maxAgeSeconds = 300) {
  const authTime = Number(request?.auth?.token?.auth_time || 0);
  const now = Math.floor(Date.now() / 1000);

  if (!authTime || authTime > now + 60 || now - authTime > maxAgeSeconds) {
    throw new HttpsError(
      "unauthenticated",
      "Reauthenticate before changing your email address"
    );
  }
}

async function requireActiveCaller(request, options = {}) {
  const uid = request?.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Login first");
  const caller = await getCurrentUser(uid);
  if (!caller || caller.status !== "active") {
    throw new HttpsError("permission-denied", "Active user account required");
  }
  assertPasswordChangeAllowed(caller, options);
  assertPasswordResetSessionFresh(request, caller);
  // Keep legacy "manager" profiles aligned with the canonical branch_manager
  // role before any callable role checks run.
  return { uid, caller: { ...caller, role: normalizeRole(caller.role) } };
}

async function requireRoles(request, allowedRoles) {
  const identity = await requireActiveCaller(request);
  if (!allowedRoles.includes(identity.caller.role)) {
    throw new HttpsError("permission-denied", "You are not authorized to perform this action");
  }
  return identity;
}

function assertBranchAccess(caller, branchId) {
  if (typeof branchId !== "string" || !branchId.trim() || branchId !== branchId.trim() || ["all", "__all_assigned__"].includes(branchId) || branchId.includes("/")) {
    throw new HttpsError("invalid-argument", "A specific branch is required");
  }
  if (caller?.role === "owner") return;
  if (!normalizeBranchIds(caller).includes(branchId)) {
    throw new HttpsError("permission-denied", "You are not authorized for this branch");
  }
}

async function requireBranch(request, branchId, allowedRoles) {
  const identity = await requireRoles(request, allowedRoles);
  assertBranchAccess(identity.caller, branchId);
  return identity;
}

function validatePositiveAmount(value, label = "amount", max = 10000000) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > max) {
    throw new HttpsError("invalid-argument", `Invalid ${label}`);
  }
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function validateText(value, label, max = 200, required = false) {
  if (value == null && !required) return "";
  if (typeof value !== "string") throw new HttpsError("invalid-argument", `Invalid ${label}`);
  const normalized = value.trim();
  if ((required && !normalized) || normalized.length > max) {
    throw new HttpsError("invalid-argument", `Invalid ${label}`);
  }
  return normalized;
}

module.exports = {
  normalizeRole,
  normalizeBranchIds,
  requireActiveCaller,
  assertPasswordChangeAllowed,
  assertPasswordResetSessionFresh,
  assertRecentAuthentication,
  requireRoles,
  assertBranchAccess,
  requireBranch,
  validatePositiveAmount,
  validateText,
};
