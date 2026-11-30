# APS Musk Pricing Archive & Labels Fix

## What this fixes

1. Shared musk pricing rows (`musk_crystal`, `musk_rumman`, `musk_tahara`) do not have `productId`, so the old Pricing page displayed them even when the only product using that musk type had been archived.
2. Pricing row labels exposed internal Firestore values such as `half_tola`, `tola`, `sample`, and `musk_crystal` directly to users.

## Behavior after patch

- A shared musk pricing tier is displayed only when at least one non-archived product still uses that musk type.
- Pricing rows linked by `productId` continue to be displayed only for an existing, non-archived product.
- Existing generic non-musk pricing rows retain their prior behavior.
- The underlying `pricing` documents and saved prices are NOT deleted or modified. If the archived musk product is restored, its retained pricing tier becomes visible again.
- `half_tola`, `tola`, `sample`, and musk pricing categories are rendered with the selected Arabic/English labels. Internal stored values remain unchanged for POS calculations.
- Search checks both raw stored values and their localized labels.

## Files

- `src/pages/Pricing.jsx`
- `src/utils/productLabels.js`
- `src/utils/pricingVisibility.js` (new)
- `src/i18n/ar.js`
- `src/i18n/en.js`

## Apply

Extract the ZIP at the project root, then run:

```powershell
npm run lint
npm run build
```

Frontend-only change. No Firebase Functions, Firestore rules, or indexes need deployment.
