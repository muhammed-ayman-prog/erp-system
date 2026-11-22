# A Perfume Story ERP — System-wide Translation Audit

**Audit scope:** read-only review of the checked-out project on 2026-11-21. No application source, Firebase data, or configuration was changed. This is Phase 1 only; no translation keys have been created and Reports work was not started.

## Architecture overview

- Main dictionary: `src/i18n.js` exports `translations`, with nested dictionaries under `en` and `ar` (lines 1 and 1238).
- Hook: `src/useTranslate.js` exports `useTranslate()`, returning `{t, tt, lang}`. `t("section.key")` walks nested keys; it also attempts a legacy flat-key search within each top-level section. Missing current-language keys fall back to English; missing English keys return the key string. Object values return `.title` or the key.
- Language state is supplied by `src/store/useApp.js` (noted as an app-store dependency of the hook). `tt(ar,en)` is an inline two-language helper, not a dictionary lookup.
- Only `en` and `ar` dictionaries are present. There is no third locale requiring translated copy.
- The helper accepts no interpolation arguments and implements no plural rules. Existing code concatenates quantities/counts with labels; that is not grammatically safe for Arabic. No ICU/message-format syntax was found in dictionary values. Missing dictionary keys are silent and leak raw key names into the UI.
- Direction handling is partly ad hoc: `ProductGrid.jsx` reads `t("dir")`; inspect whether both locale dictionaries define it. Other components use `lang === "ar"` or local RTL checks. Mixed-direction labels, identifiers, phone numbers, dates, and export columns need a focused RTL/LTR review before implementation.
- Dictionary quality concerns: file contains malformed/garbled UTF-8 sequences in visible source text (e.g. mojibake around `operations.notEnoughStock`, `cart.added`, and comments in `useTranslate.js`). A structural key-parity pass is needed. Key duplicates must be checked with a JS-aware parser because duplicate object properties are otherwise overwritten at runtime; regex scan did not establish a reliable duplicate count. No keys were added during this audit.

## Scope and method

Inspected **332 files** across `src`, `functions`, and `public` by file inventory, translation-call search, UI literal/error-pattern search, and focused review of translation helper, UI pages/components, services, export/print paths, and Cloud Function wrappers. This includes pages, features, forms, dialogs/modals, shared components, hooks, services, chart components, accessibility attributes, notifications, invoice printing, report/export code and Functions. Styling, binary assets, generated/build output and dependency code are not candidate translation sources. Static literal-pattern discovery is heuristic; JSX assembled from variables and template output is also noted where found. Exact occurrences below should be verified at the cited line in the checked-out revision before implementation.

## Findings

The project has many uncovered literals. The table groups repeated identical copy; all known occurrences are listed. **Suggested keys are proposals only.** For two-language entries, “AR / EN” gives Arabic then English. No additional language is supported.

| Exact text / copy | Locations (path:line) | Proposed key | AR / EN | Reusable existing keys |
|---|---|---|---|---|
| `Loading...` | `src/App.jsx:69,81`; `src/features/purchases/history/PurchaseHistory.jsx:58` | `common.loading` | جاري التحميل... / Loading... | `common.loading` exists |
| `لازم تدخل كود الفرع` | `src/pages/Branches.jsx:266` | `branches.validation.codeRequired` | يجب إدخال رمز الفرع / Enter the branch code | `common.error` only generic |
| `e.g. CAI-01` (placeholder example) | `src/pages/Branches.jsx:866` | `branches.codeExample` | مثال: CAI-01 / e.g. CAI-01 | none |
| `01xxxxxxxxx` (phone-format hint) | `src/pages/Branches.jsx:880` | `branches.phonePlaceholder` | 01xxxxxxxxx / 01xxxxxxxxx | none; retain format as data if desired |
| `حذف الموظف` / `Remove employee` | `src/pages/Branches.jsx:918` | `branches.removeEmployee` | حذف الموظف / Remove employee | `common.delete` (verb; not an exact accessible label) |
| `اختر فرع محدد أولًا` | `src/pages/Expenses.jsx:265,303,342`; `src/features/expenses/hooks/useLoans.js:95`; `useBonuses.js:97`; `useExpenses.js:136` | `common.selectSpecificBranch` | اختر فرعًا محددًا أولًا / Select a specific branch first | `stockEntry.selectBranch` exists; assess reuse |
| `اختر الموظف وأدخل المبلغ` | `src/pages/Expenses.jsx:270,308`; `src/features/expenses/hooks/useLoans.js:96`; `useBonuses.js:98` | `expenses.employeeAndAmountRequired` | اختر الموظف وأدخل المبلغ / Select an employee and enter an amount | no exact key |
| `أدخل مبلغًا صحيحًا` | `src/features/expenses/hooks/useLoans.js:97,126`; `useBonuses.js:99,128` | `expenses.invalidAmount` | أدخل مبلغًا صحيحًا / Enter a valid amount | `expenses.enterAmount` is related but not equivalent |
| `اختر تاريخ العملية` | `src/features/expenses/hooks/useLoans.js:98,127`; `useExpenses.js:150,226` | `expenses.selectTransactionDate` | اختر تاريخ العملية / Select a transaction date | `common.date` is only a label |
| `اختر تاريخ عملية صحيحًا، ولا يمكن اختيار تاريخ مستقبلي` | `src/features/expenses/hooks/useBonuses.js:100,129` | `expenses.invalidOrFutureDate` | اختر تاريخ عملية صحيحًا، ولا يمكن اختيار تاريخ مستقبلي / Select a valid transaction date; future dates are not allowed | none |
| `اختر الموظف` | `src/features/expenses/hooks/useLoans.js:125`; `useBonuses.js:127` | `expenses.selectEmployee` | اختر الموظف / Select an employee | `employees.selectEmployee` exists; reuse |
| `اكتب التصنيف` | `src/pages/Expenses.jsx:360`; `src/features/expenses/hooks/useExpenses.js:160,236` | `expenses.enterCategory` | اكتب التصنيف / Enter a category | `expenses.category` is a label only |
| `حدث خطأ أثناء تحميل السلف` | `src/features/expenses/hooks/useLoans.js:84` | `expenses.loadLoansFailed` | حدث خطأ أثناء تحميل السلف / Failed to load loans | `common.error` generic |
| `حدث خطأ أثناء تحميل الحوافز` | `src/features/expenses/hooks/useBonuses.js:86` | `expenses.loadBonusesFailed` | حدث خطأ أثناء تحميل الحوافز / Failed to load bonuses | `common.error` generic |
| `حدث خطأ أثناء تحميل المصروفات` | `src/features/expenses/hooks/useExpenses.js:95` | `expenses.loadExpensesFailed` | حدث خطأ أثناء تحميل المصروفات / Failed to load expenses | `common.error` generic |
| `تم إضافة السلفة` | `src/pages/Expenses.jsx:290`; `src/features/expenses/hooks/useLoans.js:114` | `expenses.loanAdded` | تم إضافة السلفة / Loan added | none exact |
| `تم تعديل السلفة` | `src/pages/Expenses.jsx:755`; `src/features/expenses/hooks/useLoans.js:141` | `expenses.loanUpdated` | تم تعديل السلفة / Loan updated | `common.updated` generic |
| `حدث خطأ أثناء إضافة السلفة` | `src/pages/Expenses.jsx:294`; `src/features/expenses/hooks/useLoans.js:117` | `expenses.addLoanFailed` | حدث خطأ أثناء إضافة السلفة / Failed to add loan | `common.error` generic |
| `حصل خطأ أثناء التعديل` | `src/pages/Expenses.jsx:736,759` | `common.updateFailed` | حدث خطأ أثناء التعديل / Update failed | `common.error` generic |
| `تم إضافة الحافز` | `src/pages/Expenses.jsx:328`; `src/features/expenses/hooks/useBonuses.js:116` | `expenses.bonusAdded` | تم إضافة الحافز / Bonus added | none exact |
| `حدث خطأ أثناء إضافة الحافز` | `src/pages/Expenses.jsx:332`; `src/features/expenses/hooks/useBonuses.js:119` | `expenses.addBonusFailed` | حدث خطأ أثناء إضافة الحافز / Failed to add bonus | `common.error` generic |
| `تم تعديل الحافز` | `src/pages/Expenses.jsx:778`; `src/features/expenses/hooks/useBonuses.js:143` | `expenses.bonusUpdated` | تم تعديل الحافز / Bonus updated | `common.updated` generic |
| `حصل خطأ أثناء تعديل الحافز` | `src/features/expenses/hooks/useBonuses.js:146` | `expenses.updateBonusFailed` | حدث خطأ أثناء تعديل الحافز / Failed to update bonus | `common.error` generic |
| `تم إضافة المصروف` | `src/pages/Expenses.jsx:376`; `src/features/expenses/hooks/useExpenses.js:191` | `expenses.expenseAdded` | تم إضافة المصروف / Expense added | none exact |
| `تم تعديل المصروف` | `src/pages/Expenses.jsx:733`; `src/features/expenses/hooks/useExpenses.js:263` | `expenses.expenseUpdated` | تم تعديل المصروف / Expense updated | `common.updated` generic |
| `تم تصدير التقرير` | `src/pages/Expenses.jsx:865`; `src/features/expenses/ExpensesPage.jsx:381` | `common.exportSuccess` | تم تصدير التقرير / Report exported | `common.exportExcel` is action label only |
| `اكتب التصنيف الجديد` | `src/pages/Expenses.jsx:1074,1563` | `expenses.newCategoryPlaceholder` | اكتب التصنيف الجديد / Enter the new category | `expenses.newCategory` is title/label |
| `🔎 بحث...` | `src/pages/Expenses.jsx:928` | `common.search` | بحث... / Search... | `common.search` exists |
| `قيمة السلفة` | `src/pages/Expenses.jsx:1839` | `expenses.loanAmountPlaceholder` | قيمة السلفة / Loan amount | `expenses.amount` exists |
| `ملاحظة` | `src/pages/Expenses.jsx:1846` | `common.note` | ملاحظة / Note | `common.note` exists |
| `قيمة البونص` | `src/pages/Expenses.jsx:2114` | `expenses.bonusAmountPlaceholder` | قيمة الحافز / Bonus amount | `expenses.amount` exists |
| `سبب` | `src/pages/Expenses.jsx:2121` | `common.reason` | السبب / Reason | `operations.reason` is related |
| `الفاتورة ملغاة بالفعل.` | `src/features/invoices/services/cancelInvoice.js:552` | `invoices.alreadyCancelled` | الفاتورة ملغاة بالفعل. / This invoice has already been cancelled. | `invoices.cancelled` status is not equivalent |
| `لا يمكن إلغاء فاتورة تم عليها Refund سابق.` | `src/features/invoices/services/cancelInvoice.js:554` | `invoices.cannotCancelRefunded` | لا يمكن إلغاء فاتورة تم رد مبلغ منها سابقًا. / An invoice with a previous refund cannot be cancelled. | none exact |
| `الفاتورة غير موجودة.` | `src/features/invoices/services/cancelInvoice.js:556` | `invoices.invoiceNotFound` | الفاتورة غير موجودة. / Invoice not found. | `common.notFound` generic |
| `إغلاق` / `Close` | `src/features/invoices/Invoices.jsx:708` | `common.close` | إغلاق / Close | `common.close` exists |
| `حدث خطأ أثناء تحميل بيانات المستخدمين` family / `Error loading data ❌` | `src/features/users/hooks/useUsersData.js:44` | `users.loadFailed` | حدث خطأ أثناء تحميل بيانات المستخدمين / Failed to load user data | `common.error` generic |
| `لازم تعمل تسجيل دخول الأول ❗` | `src/pages/Users.jsx:108` | `auth.loginRequired` | يجب تسجيل الدخول أولًا / Please sign in first | none exact |
| `املأ كل البيانات ❗` | `src/pages/Users.jsx:112` | `users.fillAllFields` | املأ جميع البيانات / Fill in all fields | none exact |
| `اختار الفرع ❗` | `src/pages/Users.jsx:119` | `branches.selectBranch` | اختر الفرع / Select a branch | `common.branch` label only |
| `اعمل Login تاني` | `src/pages/Users.jsx:125` | `auth.loginAgain` | سجّل الدخول مرة أخرى / Please sign in again | `auth.loginRequired` related |
| `User created successfully ✅` | `src/pages/Users.jsx:137` | `users.createSuccess` | تم إنشاء المستخدم بنجاح / User created successfully | none exact |
| `حصل خطأ ❌` / `Error ❌` / `err.message` | `src/pages/Users.jsx:152,170,194`; `src/features/sales/hooks/useSales.js:660` | `common.operationFailed` plus error mapping | حدث خطأ / Something went wrong | `common.error` exists; raw `err.message` unsafe/untranslated |
| `Updated ✅` | `src/pages/Users.jsx:186` | `common.updated` | تم التحديث بنجاح / Updated successfully | `common.updated` exists |
| `BUSINESS MANAGEMENT PLATFORM` | `src/pages/Splash.jsx:487`; `src/pages/Home.jsx:898` | `branding.platformTagline` | منصة لإدارة الأعمال / Business management platform | none |
| `INVENTORY`, `SALES`, `INSIGHTS` | `src/pages/Splash.jsx:519,521,523`; `src/pages/Login.jsx:332-334` | `branding.capabilityInventory/Sales/Insights` | المخزون، المبيعات، التحليلات / Inventory, Sales, Insights | `navigation.sales`, `inventory.title` may be reused; insights no exact |
| `PLEASE WAIT` / `Loading` | `src/pages/Splash.jsx:534,536` | `common.pleaseWait` / `common.loading` | يُرجى الانتظار / Please wait; جاري التحميل / Loading | `common.loading` exists |
| `A Perfume Story brand mark` | `src/pages/Splash.jsx:540` (accessible label) | `branding.brandMarkLabel` | شعار A Perfume Story / A Perfume Story brand mark | product/app name is brand and may remain untranslated; accessible descriptor is copy |
| `YOUR BUSINESS, IN GOOD HANDS` | `src/pages/Splash.jsx:581` | `branding.trustTagline` | أعمالك في أيدٍ أمينة / Your business, in good hands | none |
| `History / Timeline` | `src/features/purchases/components/Tabs.jsx:4` | `stockEntry.historyTimeline` | السجل / الخط الزمني / History / Timeline | `common.history` exists; `stockEntry` section has related keys |
| `A-Z` | `src/pages/Customers.jsx:128` | `common.sortAZ` | أ-ي / A-Z | none (may be locale-specific functional notation) |
| `Inventory 📦` | `src/pages/Inventory.jsx:648` | `inventory.title` | المخزون / Inventory | existing `inventory.title` |
| `Reports` | `src/pages/Reports.jsx:236` | `navigation.reports` | التقارير / Reports | existing `navigation.reports` |
| `Sales`, `Invoices`, `Avg`, `Sales Over Time`, `Branch Sales`, `Distribution`, `Top Products` | `src/pages/Reports.jsx:284-285,286,297,313,328,340` | `reports.*` scoped keys | المبيعات، الفواتير، المتوسط، المبيعات بمرور الوقت، مبيعات الفروع، التوزيع، أفضل المنتجات / Sales, Invoices, Average, Sales Over Time, Branch Sales, Distribution, Top Products | `dashboard.sales`, `dashboard.invoices`, `dashboard.mostProfitableProducts` related |
| `Close` | `src/pages/Reports.jsx:361` | `common.close` | إغلاق / Close | `common.close` exists |
| `❌ غير مسموح`, `✅ تم تصفير السيستم بنجاح`, `❌ حصل خطأ` | `src/pages/Reports.jsx:172,204,209` | `reports.notAllowed`, `system.resetSuccess`, `common.error` | غير مسموح / Not allowed; تمت إعادة ضبط النظام بنجاح / System reset successfully; حدث خطأ / Something went wrong | `common.error` exists |
| `Price Updated Successfully`, `Failed To Update Price` | `src/pages/Pricing.jsx:395,401,486,492` | `pricing.updateSuccess`, `pricing.updateFailed` | تم تحديث السعر بنجاح / Price updated successfully; فشل تحديث السعر / Failed to update price | `common.updated` generic |
| `Product / Size`, `Container`, `Category`, `Price`, `Product`, `Type`, `French`, `Oriental` | `src/pages/Pricing.jsx:553-556,716-717,849-850,986,1054` | `pricing.table.*` | المنتج / الحجم، العبوة، الفئة، السعر، المنتج، النوع، فرنسي، شرقي / Product / Size, Container, Category, Price, Product, Type, French, Oriental | `products.*` and `common.price` reusable where exact |
| `Invoice` | `src/pages/Invoices.jsx:865` (print document title) | `invoice.invoice` | فاتورة / Invoice | `invoice.invoice` exists |
| `رقم الفاتورة`, `اسم العميل`, `اكتب سبب الإلغاء...` | `src/pages/Invoices.jsx:1575,1594,3177` | `invoices.number`, `customer.name`, `invoices.cancelReasonPlaceholder` | رقم الفاتورة، اسم العميل، اكتب سبب الإلغاء... / Invoice number, Customer name, Enter cancellation reason... | `invoices.number`, `customer.name` exist |
| `Search product...` | `src/pages/Inventory.jsx:752`; `src/pages/Purchases.jsx:751` | `products.search` | ابحث عن منتج... / Search product... | `products.search` exists (value “Search product...”) |
| `Search` / `Clear search` / `Search shortcuts` (paired locale literals) | `src/pages/Home.jsx:780-798` | `common.search`, `common.clearSearch`, `home.searchShortcuts` | ابحث / Search; مسح البحث / Clear search; البحث في الاختصارات / Search shortcuts | `common.search` exists |
| `Find a workspace...` | `src/pages/Home.jsx:780` | `home.findWorkspace` | ابحث عن مساحة عمل... / Find a workspace... | `common.search` related |
| `Hide password` / `Show password` | `src/pages/Settings.jsx:750`; `src/pages/Login.jsx:398` | `auth.hidePassword` / `auth.showPassword` | إخفاء كلمة المرور / Hide password; إظهار كلمة المرور / Show password | none exact |
| Login marketing copy: `beautifully in sync.`, `WELCOME TO YOUR WORKSPACE`, `Welcome back.`, `Sign in to continue to your business workspace.`, `Email address`, `Password`, `Signing you in...`, `Sign in to workspace`, `ONE BRAND. ONE WORKSPACE.`, `APS BUSINESS PLATFORM` | `src/pages/Login.jsx:324,357-359,363,381,427,429,444-445` | `login.*` | متناغمون بانسجام / beautifully in sync; أهلًا بك في مساحة عملك / Welcome to your workspace; أهلًا بعودتك / Welcome back; سجّل الدخول للمتابعة إلى مساحة عملك / Sign in to continue to your business workspace; البريد الإلكتروني / Email address; كلمة المرور / Password; جارٍ تسجيل الدخول... / Signing you in...; تسجيل الدخول إلى مساحة العمل / Sign in to workspace; علامة واحدة. مساحة عمل واحدة. / One brand. One workspace.; منصة APS للأعمال / APS business platform | `common.email/password`, `common.loading` exist |
| `name@company.com`, `Enter your password` | `src/pages/Login.jsx:372,389` | `login.emailPlaceholder`, `login.passwordPlaceholder` | name@company.com / name@company.com; أدخل كلمة المرور / Enter your password | `common.password` is label only |
| `Search product...` (purchase search), `🔍 Search product...` | `src/pages/Purchases.jsx:751` | `stockEntry.searchProduct` | ابحث عن منتج... / Search product... | `stockEntry.searchProduct` exists; check why untranslated instance |
| `في مشكلة ❌`, `✅ تم التراجع`, `❌ حصل خطأ` | `src/pages/Purchases.jsx:224,272,274` | `stockEntry.purchaseFailed`, `purchaseHistory.undoSuccess`, `common.error` | حدثت مشكلة / Something went wrong; تم التراجع / Undo successful; حدث خطأ / Something went wrong | `purchaseHistory.undoSuccess` exists |
| `Product / Size` and labels emitted by export/print | `src/utils/exportReports.js`, `src/utils/exportClosingPDF.js`, `src/features/invoices/utils/printInvoice.js` (review export headers/print markup) | `exports.*` / `invoice.*` | Use corresponding Arabic labels in the table; all supported locale count=2 | Existing invoice/common/report keys may apply |
| Raw operation/backend error messages delivered to toast | `src/pages/Operations.jsx:426,674,771,1093,1167,1229,1408,1729`; `src/features/sales/hooks/useSales.js:660`; expenses hooks use `err?.message` (listed above); invoice cancel service handles errors at 552-560 | `errors.*` (map stable codes to UI messages) | Provide translated safe messages per recognized business error | Existing `operations.*` contains `sameBranch`, `notEnoughStock`, `alreadyReversed`, `fillRequiredFields`, `productAlreadyExists`; reuse these if matching |

### Firebase Cloud Function errors

`functions/index.js`, `functions/purchases.js`, `functions/branches.js` and `functions/utils/*` were reviewed for callable error surfaces. `functions/utils/withLog.js:146,165` stores/logs `error.message`; those log values are developer/audit data and are excluded unless sent directly to the client. The client currently forwards raw errors in the paths above, so server `HttpsError` codes/messages may surface in English or as identifiers. Inspect callable throws and map stable codes at the client boundary. Server-side API identifiers and internal error codes themselves are excluded; the user-facing rendered message is not. Generic Firebase transport messages should be replaced with a localized generic copy, while known domain errors map to existing matching keys.

### Excluded strings and reasons

- Brand/product/branch names (e.g. A Perfume Story, product/customer/employee names, branch names): data or protected branding, not translation findings; marketing descriptors around logos remain findings.
- Invoice numbers, IDs, SKUs, phone numbers, dates, quantities, amounts, currency codes, API/callable names, enum values, and internal field names: identifiers/data, not prose.
- User-entered customer notes/tags, product names, employee names, branch address/manager, free-form reasons: user-generated content, do not translate.
- `console.*`, `logger.*`, audit payloads and developer-only diagnostic messages: excluded unless a code path renders the value to a user. Error `message` propagation is separately flagged above.
- CSS class names, chart data keys, file names, sheet identifiers such as `Branches`/`Products`/`Daily`, and technical column keys: excluded as internal/export schema identifiers; visible export headers remain in scope.
- Numeric placeholders such as `0`, size grades `A/B/C`, units (`ml`), file formats (`PDF`/`Excel`) and payment brands (`Visa`, `InstaPay`) are treated as domain labels/standardized names; existing labels can be reused when context is user-facing.

## Missing and duplicate key checks

- Only `en` and `ar` locale roots exist. Missing keys across locales are a concern because `t()` silently falls back to English; there is no runtime warning.
- `t("dir")` usage in `src/features/sales/components/ProductGrid.jsx` requires verifying that both dictionaries return the expected literal `rtl` / `ltr`. Several referenced keys elsewhere appear potentially absent based on call sites (e.g. `common.noData`, `common.status`, `common.success`, `expenses.totalEmployees`, `waste.topWasteType`, `waste.operations`, `products.enterOilQty`, `products.noPrice`). Confirm via a structural extraction before implementation.
- No interpolation/plural APIs exist. Calls that build strings with `${count} ${t(key)}` should be redesigned for Arabic plural forms or validated as invariant units. Also inspect strings with apostrophes, dates, and mixed-direction identifiers.
- Duplicate object keys cannot be safely counted by grep; JavaScript object literal duplicate properties overwrite earlier values. Run a parser-based duplicate-key and `en`/`ar` key parity check in implementation review; no dictionary edits were made in this phase.

## Files requiring changes

Candidate files include the locations in the findings table, spanning `src/App.jsx`, `src/pages/*`, `src/components/*`, `src/features/*`, `src/utils/*`, and client service/hooks. Translation dictionaries and `useTranslate.js` are likely change targets later, as are corresponding tests if present. Backend Functions should change only if confirmed user-visible server copy is intentionally localized server-side; otherwise map callable error codes on the client. This list is a candidate inventory, not authorization to edit.

## Recommended implementation order

1. Run parser-backed inventory of dictionary keys: locale parity, duplicate keys, missing referenced keys, `dir` values and malformed encoding; agree on canonical keys.
2. Add/reuse common validation, success, loading and accessibility labels, then replace duplicated expense/user/branch flows.
3. Map invoice, purchase, pricing, inventory and operations errors by stable domain codes; ensure raw Firebase/server errors never appear untranslated.
4. Localize login/splash/home and remaining page headings, chart labels, accessibility names, modals, forms and notifications.
5. Audit print/PDF/Excel headers and generated content separately, including RTL layout/font support and filenames/sheet labels where visible.
6. Review Arabic grammar, pluralization, interpolation, date/number formatting and mixed RTL/LTR content. Add automated parity and missing-key checks only after approval.

**End of Phase 1 report.** No source changes were made; await review and explicit approval before implementation.
