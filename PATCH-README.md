# APS – Branch Daily Target Patch

## What this patch changes

- Adds a separate **Branch Daily Target** section inside the existing Bonuses tab.
- The form contains only the amount, operation date, and optional note. It never asks for, stores, or assigns the target to an employee.
- The branch comes from the selected operation branch. Branch Managers remain restricted to their assigned branch by the callable backend; the Owner can choose a specific branch using the existing branch selector.
- The operation date defaults to the current Cairo business date and can be changed to a past date. Future dates are rejected. Posting to a closed business date is rejected until an Owner reopens that date.
- Adds a target history table and an edit dialog for users who already have the existing expense-edit permission.
- Stores target records in a separate Firestore collection named `branchDailyTargets`. This keeps branch targets out of employee bonus statistics, employee rankings, and employee performance reports.
- Daily Closing reads the target records for the selected branch and business date from the server, deducts their total from expected cash alongside employee bonuses, and stores the two totals as separate fields. The target amount is included exactly once.
- Daily Closing UI, closing history, and PDF export show employee bonuses and branch daily targets as separate lines. Older closing records without a target field display zero for the new line.

## Apply the patch

Extract this ZIP into the project root and allow the files to merge/overwrite:

```powershell
Expand-Archive -Path .\APS-Branch-Daily-Target-Patch.zip -DestinationPath . -Force
```

## Validate locally

From the project root:

```powershell
npm run lint
npm run build
```

Then:

```powershell
cd functions
npm test
cd ..
```

## Deploy

Deploy the new callable functions, updated server-side daily closing calculation, Firestore read rules, and the composite index:

```powershell
firebase deploy --only functions:createBranchDailyTarget,functions:updateBranchDailyTarget,functions:createDailyClosing,firestore:rules,firestore:indexes --project erp-system-8179a
```

Deploy the updated frontend separately:

```powershell
firebase deploy --only hosting --project erp-system-8179a
```

The daily closing callable must be redeployed along with the new target callables. The new collection's rules and index must also be deployed before using the target list in the UI.
