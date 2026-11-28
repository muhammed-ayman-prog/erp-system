APS ESLint Cleanup - Batch 3

Files in this patch:
- src/components/Layout.jsx
- src/components/Notifications.jsx
- src/features/customers/hooks/useCustomerLookup.js
- src/features/sales/hooks/useProducts.js

Changes:
- Derive mobile drawer openness from the active route and keep route-change focus handling without effect-driven setState.
- Scope system notifications to the active user uid, preventing cross-account stale notification display.
- Derive customer lookup data by the current phone/branch key, avoiding synchronous state clearing in the effect.
- Use a stable empty inventory map as the fallback for the products stock memo.

No lint rules were disabled. No production data or Firebase configuration was changed.
Apply the four source files, then run npm run lint and npm run build.
