# APS Compact Mobile Topbar Patch

## Target
- Project: ERP A Perfume Story (APS)
- Source baseline used for the unchanged layout files: `ERP-System-Final(3).zip` (2026-11-26)
- Scope: mobile topbar only (`max-width: 600px`)

## Files in this patch
- `src/main.jsx` — adds one import for the isolated mobile topbar stylesheet.
- `src/mobile-topbar.css` — compact mobile-only layout overrides.

## What changes
- Reduces the mobile header from a tall multi-row arrangement to two compact rows.
- Row 1 places the menu button and page title alongside language and user controls.
- Row 2 keeps the branch selector full width.
- Reduces mobile padding and control dimensions.
- Includes a narrower-device adjustment for screens up to 360px.

## What does not change
- Desktop and tablet layout (all rules are scoped to `max-width: 600px`).
- Navigation drawer behavior, branch-selection logic, user menu, language menu, roles, permissions, routes, Firebase, Firestore, Cloud Functions, and data.
- No dependency changes and no Firebase deployment required.

## Installation
1. Back up the current project.
2. Extract this ZIP into the project root, preserving folders and allowing `src/main.jsx` to be replaced.
3. Run:
   ```powershell
   npm run lint
   npm run build
   ```
4. Test Arabic RTL and English LTR on a narrow phone viewport, including branch selection, language menu, user menu, and navigation drawer.

## Validation performed during patch preparation
- Confirmed the import path points to the included stylesheet.
- Parsed the new CSS successfully.
- Confirmed the CSS rules are scoped to mobile widths only.
- ZIP archive integrity checked.

A full ESLint/Vite build must be run in the user's project environment.
