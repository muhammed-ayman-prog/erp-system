export const ALL_ASSIGNED_BRANCHES = "__all_assigned__";

export function canAccessBranch(
  user,
  branchId
) {

  if (!user) {
    return false;
  }

  // 👑 owner
  if (
    user.role === "owner"
  ) {
    return branchId !== ALL_ASSIGNED_BRANCHES;
  }

  if (
    typeof branchId !== "string" ||
    !branchId.trim() ||
    branchId === "all" ||
    branchId === ALL_ASSIGNED_BRANCHES
  ) {
    return false;
  }

  return getAuthorizedBranchIds(user).includes(branchId.trim());
}

export function getAuthorizedBranchIds(user) {
  if (!user || user.role === "owner") return [];

  const assigned = Array.isArray(user.branchIds) ? [...user.branchIds] : [];
  if (typeof user.branchId === "string") assigned.push(user.branchId);

  return [
    ...new Set(
      assigned
        .filter((branchId) => typeof branchId === "string")
        .map((branchId) => branchId.trim())
        .filter(
          (branchId) =>
            branchId.length > 0 &&
            branchId !== "all" &&
            branchId !== ALL_ASSIGNED_BRANCHES
        )
    ),
  ];
}

export function getEffectiveBranchId(user, selectedBranch) {
  if (!user) return "";

  if (user.role === "owner") {
    return selectedBranch === ALL_ASSIGNED_BRANCHES
      ? "all"
      : selectedBranch || "all";
  }

  const authorizedBranchIds = getAuthorizedBranchIds(user);
  if (authorizedBranchIds.includes(selectedBranch)) {
    return selectedBranch;
  }

  if (user.role === "supervisor") {
    return authorizedBranchIds.length ? ALL_ASSIGNED_BRANCHES : "";
  }

  return authorizedBranchIds[0] || "";
}

export function getBranchScope(user, selectedBranch) {
  if (!user) return { type: "none", branchIds: [] };

  const effectiveBranchId = getEffectiveBranchId(user, selectedBranch);
  if (!effectiveBranchId) return { type: "none", branchIds: [] };

  if (user.role === "owner" && effectiveBranchId === "all") {
    return { type: "ownerAll", branchIds: [] };
  }

  if (
    user.role === "supervisor" &&
    effectiveBranchId === ALL_ASSIGNED_BRANCHES
  ) {
    return {
      type: "assigned",
      branchIds: getAuthorizedBranchIds(user),
    };
  }

  if (getAuthorizedBranchIds(user).includes(effectiveBranchId)) {
    return { type: "branch", branchIds: [effectiveBranchId] };
  }

  if (user.role === "owner" && effectiveBranchId !== ALL_ASSIGNED_BRANCHES) {
    return { type: "branch", branchIds: [effectiveBranchId] };
  }

  return { type: "none", branchIds: [] };
}
