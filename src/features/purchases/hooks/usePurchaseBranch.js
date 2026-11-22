import { useEffect, useMemo } from "react";

import { useApp } from "../../../store/useApp";
import { useAuth } from "../../../store/useAuth";
import {
  getAuthorizedBranchIds,
  getEffectiveBranchId,
} from "../../../utils/branchAccess";

export default function usePurchaseBranch() {
  const { user } = useAuth();
  const { selectedBranch, setSelectedBranch } = useApp();
  const isOwner = user?.role === "owner";

  const authorizedBranchIds = useMemo(
    () => getAuthorizedBranchIds(user),
    [user?.role, user?.branchIds]
  );

  const effectiveBranchId = useMemo(() => {
    if (isOwner) return selectedBranch || "all";
    return getEffectiveBranchId(user, selectedBranch);
  }, [isOwner, selectedBranch, user]);

  useEffect(() => {
    if (user && !isOwner && selectedBranch !== effectiveBranchId) {
      setSelectedBranch(effectiveBranchId);
    }
  }, [user, isOwner, effectiveBranchId, selectedBranch, setSelectedBranch]);

  const canSaveToBranch = Boolean(
    effectiveBranchId &&
      effectiveBranchId !== "all" &&
      (isOwner || authorizedBranchIds.includes(effectiveBranchId))
  );

  return {
    user,
    branchId: effectiveBranchId,
    isOwner,
    canSaveToBranch,
    authorizedBranchIds,
  };
}
