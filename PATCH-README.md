# APS Dashboard Arabic Label Fix

## Change
- Changes the Arabic sidebar label for `sidebar.dashboard` from **الشاشة الرئيسية** to **لوحة التحكم**.
- Changes the corresponding `navigation.dashboard` Arabic label to **لوحة التحكم** for consistent naming wherever that translation key is used.
- Keeps `sidebar.home` as **الرئيسية**, so Home and Dashboard remain clearly distinct.
- English labels and permissions are unchanged.

## Apply
1. Back up the current project or commit your changes.
2. Extract this ZIP directly into the project root, for example:
   `C:\Users\zSkull\ERP-System-Final`
3. Allow the `src/i18n.js` file to be replaced.
4. Run:
   ```powershell
   npm run lint
   npm run build
   ```

No Firebase deployment is required. This is a translation-only frontend change.

## Compatibility
Prepared against the APS Executive Dashboard Insights patch based on commit `85070fc`. It includes the dashboard translation dictionary from that patch; apply it after the Executive Dashboard Insights patch and the Dashboard Sidebar patch.
