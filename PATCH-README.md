# APS ESLint Cleanup — Batch 2

This batch removes four remaining hook/state warnings without disabling lint rules.

## Included files
- `src/features/invoices/hooks/usePagination.js`
- `src/features/sales/hooks/useProducts.js`
- `src/features/operations/hooks/useTransferRequests.js`
- `src/features/waste/Waste.jsx`

## What changed

1. Pagination state is now associated with the current `items` array identity. A changed data set derives page 1 immediately, so there is no synchronous `setPage(1)` in an effect.
2. Owner-only product costs are held with their owner UID and exposed only while the current authenticated user is that same Owner. The effect no longer calls `setProductCosts({})` for non-Owner roles.
3. Transfer request state is scoped by enabled state, UID, role, and assigned branch IDs. On scope changes, old data is hidden immediately and loading is derived until the new subscription returns. No synchronous state clearing occurs in the effect.
4. Waste history memoization relies on memoized `getProductName` and `getWasteTypeLabel` callbacks; redundant direct `products` and `t` dependencies were removed.

## Validation after applying
From the project root:
```powershell
npm run lint
npm run build
```

Then run role/branch-switch smoke tests:
- In Sales POS, switch between assigned branch selections and confirm inventory data refreshes.
- Switch Owner to Sales and verify product cost fields never appear for Sales.
- Switch users/roles in Operations and confirm transfer request lists refresh and do not show prior-user data.
- Change filters in Waste and verify the visible rows remain correct.
- Change invoice filters/search results and confirm pagination returns to page 1.

Do not deploy based only on lint improvement. Keep using the local Firebase Emulator for regression tests.
