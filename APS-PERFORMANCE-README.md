# APS Performance Optimization Patch

## Baseline
Prepared against the source files in `APS-Performance-Optimization-Source.zip` uploaded in this conversation. The archive did not include `.git`, `node_modules`, or a Git commit identifier. Apply to that same project snapshot; back up the project first and compare files if your working tree has newer edits.

## What changes

### Route-level code splitting
- Converts Login, Splash, Home, POS, Daily Closing, Branches, Users, Settings, Operations, Expenses, Waste, Returns, Purchase History, Dashboard, Reports, Targets, Inventory, Customers, Invoices, Logs, and Pricing into lazy route imports.
- Loads `Layout` lazily as part of the protected application routes. Its animation/navigation dependencies are no longer needed for the initial unauthenticated entry.
- Keeps route paths, nested route structure, `ProtectedRoute` wrappers, and permission arrays unchanged.

### Firebase service separation
- Adds `firebaseApp.js`, `firebaseAuth.js`, `firebaseDb.js`, and `firebaseFunctions.js`.
- Preserves the Firebase config, project ID, Functions region (`us-central1`), emulator project ID, and emulator hosts/ports.
- The auth store starts with Firebase Auth only. It dynamically imports Firestore after Firebase reports a signed-in user, then reads the same `users/{uid}` profile as before. The store stays in its loading state during this profile bootstrap so protected routes do not render prematurely.
- Branch subscription code loads dynamically when the authenticated Layout mounts.
- Feature modules now import the Firebase service they actually use (Auth, Firestore, or Functions). `src/firebase.js` remains as a compatibility barrel exporting all three named services.

### Export code loads on demand
- ExcelJS is dynamically imported only when an Excel export is requested.
- jsPDF and jspdf-autotable are dynamically imported only when a PDF export is requested.
- Existing call sites for PDF generation were updated to await the asynchronous loading path. The report/export data and business calculations were not intentionally changed.

### Amiri font is a static TTF asset, not a large JS string
- Extracts the embedded font into `public/fonts/Amiri-Regular.ttf` (421,196 bytes).
- Adds `src/utils/registerAmiriFont.js`; it fetches and registers the font only when a PDF document is created.
- The previous generated font module `src/assets/fonts/Amiri-Regular-normal.js` is obsolete. It is no longer imported, so its Babel deoptimization note should disappear. Delete the old file after extraction by running `CLEANUP-OLD-AMIRI-FONT.ps1` from the project root.

## Static dependency graph comparison
An AST-based source graph check starting from `src/main.jsx` found:

| Measure | Uploaded source | Optimized source |
|---|---:|---:|
| Statically reachable JS/JSX modules | 129 | 22 |
| Source bytes in that graph | 1.38 MiB | 0.13 MiB |

This is a **source-level import graph measurement**, not a production bundle size. It shows that the initial static graph no longer reaches page components or statically imports Firestore, Functions, Recharts, Framer Motion, jsPDF, jspdf-autotable, or ExcelJS. Firebase Auth remains in the entry path for session detection. For an already authenticated user, Firestore is loaded on demand to validate the profile before the protected app opens.

The Workbox/PWA precache strategy is deliberately unchanged to preserve the existing offline behavior. The service worker may still precache route chunks during installation; code splitting reduces the initial app entry's parse/execute burden and defers route/export dependencies until needed, but does not necessarily reduce the total offline precache download.

## What is not changed
- No Firestore Rules, indexes, collections, document schemas, Cloud Functions, or backend source.
- No sales, invoice, return, target, stock, expense, waste, or financial calculation logic intended to change.
- No route URL, role permission, branch scoping, or authorization rule changes.
- No Firebase project, region, or emulator port changes.

## Apply
1. Back up the project.
2. Extract this ZIP directly into the project root and allow files to overwrite their matching paths.
3. Run `CLEANUP-OLD-AMIRI-FONT.ps1` from the project root (or delete `src/assets/fonts/Amiri-Regular-normal.js` manually).
4. Run:

```powershell
npm run lint
npm run build
```

## Smoke tests after applying
1. Logged-out start: open `/login` and confirm the login page renders.
2. Sign in with a valid account; confirm the auth/profile loading state completes and the browser reaches the same protected route as before.
3. Confirm the branch selector loads and each role still sees only its authorized branches.
4. Test Firebase Emulator mode with `VITE_USE_EMULATORS=true` and the existing ports.
5. Open POS and create a test invoice in a safe test environment.
6. Open Dashboard, Reports, Inventory, Invoices, Expenses, Waste, and Operations.
7. Export Excel from Reports and Expenses.
8. Export Arabic and English PDFs from Reports and Daily Closing History; verify Arabic glyphs render correctly.
9. Check the Vite build output for the new initial bundle size and any remaining chunks over 500 KB. Do not assume the warning is gone until your local build confirms it.

## Validation performed while preparing this patch
- Uploaded source ZIP integrity: PASS.
- JS/JSX syntax transpilation check: PASS across 309 source files.
- Relative import path resolution: PASS across 309 source files.
- Static dependency graph: PASS (comparison above).
- Full ESLint and Vite production build: **not run here** because the uploaded archive did not include `node_modules`, and a full dependency installation was not available in this preparation environment. Run the commands above on the project machine before pushing.
