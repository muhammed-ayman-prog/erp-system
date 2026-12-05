APS — First Fixes Patch
Date: 2026-12-05

Included changes
1. Responsive viewport detection now uses the existing useIsMobile hook on DailyClosingHistory, DailyClosing, Inventory, AppDrawer and FloatingCartButton. This updates the layout when the viewport changes or the device rotates.
2. Invoice refund/cancel actions are hidden unless the role is one of the management roles already permitted by the corresponding callable functions. This prevents Sales users from seeing actions that the backend will reject.
3. The handover reset script now includes businessDayLocks, businessDayLockShards and exchangeRequests in its backed-up/cleared collections. This prevents old closed-day gate records from remaining after dailyClosings are cleared.

How to apply
Extract this ZIP into the APS project root and allow it to overwrite the seven listed files. Review the changes in Git before committing.

Safety
- This patch does NOT execute the Firestore reset. Do not run the destructive reset against Production until the dry-run output and backup are reviewed.
- The cancellation policy mismatch remains a separate decision: the backend currently permits owner, supervisor, branch_manager and assistant_manager to cancel invoices, while SALES_DELETE is only implied for Owner in the role matrix and is not enforced by the callable. This patch aligns the UI with the current backend, not a new policy.
- Build and ESLint could not be run because node_modules are not included in the audit archive and dependency installation is unavailable in this environment. i18n:check passed and the reset script passed Node syntax checking.
