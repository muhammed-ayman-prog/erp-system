# APS Localization Lint Fix Patch

This patch fixes the three lint findings reported after applying `APS-Full-Arabic-Localization-Patch.zip`.

## Files included

- `src/features/sales/components/ProductPopup.jsx`
  - Adds `lang` to the `useMemo` dependency list so the formatted container unit follows language changes and React Compiler/exhaustive-deps warnings are resolved.
- `src/pages/Reports.jsx`
  - Removes the unused `localizePaymentMethod` helper that triggered `no-unused-vars`. No report column currently consumes that helper, so this removes dead code without changing report output.
- `src/pages/Returns.jsx`
  - Passes the current `lang` value to the four Returns summary cards, fixing the undefined identifier while preserving locale-aware number formatting.

## Apply

Extract this ZIP into the project root and overwrite the three files.

Then run:

```powershell
npm run lint
npm run build
```

This is a frontend-only patch. It does not change Cloud Functions, Firestore rules, indexes, or business logic.
