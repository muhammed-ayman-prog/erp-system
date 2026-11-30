# APS Audit Logs Localization Fix

## What this fixes

- Adds Arabic and English labels for `ADD_BRANCH_DAILY_TARGET` and `UPDATE_BRANCH_DAILY_TARGET` in `logs.logActions`.
- Translates the system-generated target name `Branch Daily Target` in the audit log table (desktop and mobile) and the audit details drawer.
- Keeps user-entered target names, branch names, and user names unchanged.
- No Firebase Functions, Firestore rules, indexes, or database records are changed.

## Apply

Extract this ZIP into the project root and overwrite the included files. Then run:

```powershell
npm run lint
npm run build
```

This is a frontend-only localization fix.
