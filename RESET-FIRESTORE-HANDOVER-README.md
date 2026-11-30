# APS — Final Firestore handover reset

This patch updates the production handover reset script. It is a destructive production-data tool. Its default mode is **read-only preview**; no data is changed unless all explicit `--apply` confirmation flags are supplied.

## Exact final state requested

### Branches retained (exactly eight)

- Abbas Akkad 1 / عباس العقاد 1
- Abbas Akkad 2 / عباس العقاد 2
- Abbas Akkad 3 / عباس العقاد 3
- El Rehab / الرحاب
- Madinaty / مدينتي
- El Obour / العبور
- City Stars 1 / سيتي ستارز (the existing code's `City Stars` label is treated as City Stars 1)
- City Stars 2 / سيتي ستارز 2

The script matches each branch against the Firestore `branches` document's `name` field. It refuses destructive execution unless every requested branch matches exactly once. Preview output shows matching document IDs and codes.

### Retained branch staff fields — newly included

- On each of the eight retained branch documents, `manager` will be set to an empty string (`""`).
- On each of the eight retained branch documents, `employees` will be set to an empty array (`[]`).
- No other fields on those eight branch documents are intentionally changed.
- **Before the first write**, the script saves the original `manager` and `employees` values for all eight retained branches in the local backup file under `retainedBranchStaffBeforeReset`. The backup also records whether each field existed before the reset, so the original state is documented accurately.
- Preview mode shows whether each branch currently has a manager value and how many employee entries are present. It does not display employee names.

### Users

- Keep only `admin@dev.com` in both Firebase Authentication and Firestore `users`.
- All other Firebase Authentication accounts and all other Firestore user profiles are deleted.
- The script verifies the retained account exists, has a matching Firestore profile, and has role `owner`; otherwise it stops before changing data.
- Firebase Authentication passwords cannot be exported or restored. The backup stores account metadata only, not passwords.

### Products and pricing

- Keep all non-archived product records.
- Permanently delete products whose `isArchived`, `archived`, or `status: "archived"` indicates they are archived.
- Delete `productCosts` documents. In the current APS sales calculation, missing product cost data resolves to zero; later, enter real product costs from the owner UI when ready to calculate profit margins.
- Keep general `pricing` records unchanged.
- Delete only pricing records whose explicit `productId` points to a product being deleted as archived.

### Inventory and counters

- Remove inventory documents that reference branches outside the retained eight, archived/deleted products, or non-canonical IDs.
- Keep/create one canonical inventory document for each retained branch × active product and set `quantity: 0`.
- Keep/create one counter for each retained branch and set `lastNumber: 0`; delete counters for removed branches.

### Operational/test data

All documents and nested subcollections are deleted from:

`bonuses`, `branchDaily`, `branchDailyTargets`, `customers`, `dailyClosings`, `expenses`, `loans`, `logs`, `monthlyEmployeeTargets`, `monthlyTargets`, `purchases`, `returnFinancials`, `returnedItemCosts`, `returned_items`, `returns`, `saleFinancials`, `sales`, `stock`, `stockFinancials`, `transfers`, `transferRequests`, `notifications`, `adjustments`, `productLogs`, `waste`, `returned_stock`, and `reports`.

## Installation

Extract the patch into the APS project root, preserving the `scripts` folder. It replaces:

- `scripts/reset-firestore-for-handover.cjs`
- `RESET-FIRESTORE-HANDOVER-README.md`

## Before running

1. Stop all users from using APS. No sales, purchases, transfers, returns, inventory edits, daily closings, or user changes should occur during the reset.
2. Confirm `.firebaserc` points to `erp-system-8179a`.
3. Make sure Google Cloud CLI is installed and the signed-in Google account has permissions to read/delete Firestore data and manage Firebase Authentication users.
4. Authenticate without adding a service-account key to the repository:

   ```powershell
   gcloud auth application-default login
   gcloud auth application-default set-quota-project erp-system-8179a
   ```

5. Run a fresh preview using this updated script and inspect the eight branch IDs/names, branch manager/employee counts, archived products, admin identity, user counts, and collection counts:

   ```powershell
   node .\scripts\reset-firestore-for-handover.cjs --dry-run
   ```

   Preview mode makes no changes. If any of the eight branches is missing or duplicated, do not apply; fix the branch name or tell the developer so the aliases can be adjusted.

## Execute only after reviewing the updated preview

```powershell
node .\scripts\reset-firestore-for-handover.cjs --apply --confirm-project erp-system-8179a --confirm-reset APS-FINAL-HANDOVER
```

The script creates a local JSON backup **before its first production write**. That backup includes:

- All Firestore documents the script will delete or alter, recursively where applicable.
- Original `manager` and `employees` field values and field-presence flags for each of the eight retained branches.
- Authentication account metadata for accounts being deleted (not passwords).

The backup contains sensitive company, customer, employee, financial, and user information. Store it securely and do not send it in public channels. Firebase Authentication passwords cannot be exported or restored from this backup; deleted accounts would need to be recreated and assigned new passwords.

## After reset — mandatory go-live steps

- Re-enter and physically reconcile the actual opening inventory for all eight branches before the first sale. Inventory quantities are deliberately zero after reset.
- Add new employees/users from the retained Owner account; branch employee lists will be empty until you add the new employees.
- Enter actual product costs later from the owner interface when ready to calculate profit margins. Until then, cost/profit calculations will use zero cost.
- Test a sale, invoice numbering, return flow, purchase receipt, transfer, and daily closing before opening to all employees.

The script does not change active product records, general pricing configuration, other fields on the eight retained branch records, Firebase project settings, deployed functions, hosting, or Firebase Storage.
