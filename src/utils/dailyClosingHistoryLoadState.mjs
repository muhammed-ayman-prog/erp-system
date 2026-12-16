/**
 * Derive the history page's loading/error UI from the currently selected
 * branch and request key. This avoids clearing state synchronously in effects
 * when the branch changes or a retry starts.
 */
export function deriveDailyClosingHistoryLoadState(branchId, requestKey, state) {
  const hasBranch = typeof branchId === "string" && branchId.trim().length > 0;
  const matchesCurrentRequest = Boolean(
    hasBranch &&
    state &&
    state.branchId === branchId &&
    state.requestKey === requestKey
  );

  return {
    loading: hasBranch && (
      !matchesCurrentRequest || state.status === "loading" || state.status === "idle"
    ),
    loadError: hasBranch && matchesCurrentRequest && state.status === "error",
  };
}
