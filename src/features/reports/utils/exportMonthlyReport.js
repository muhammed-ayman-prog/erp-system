import { formatInteger } from "../../../utils/numberFormat";

import { getBusinessDateKey, getRecordBusinessDate, normalizeBusinessDateKey } from "../../../utils/businessDay";
import {
  EXCHANGE_PAYMENT_METHODS,
  getExchangeSettlementAmounts,
  isExchangeReplacementSale,
} from "../../../utils/exchangeRecords.js";
import { getReturnAmount } from "../../../utils/returnAmount.js";
import { buildPaymentMethodsSummary } from "./paymentMethodSummary.js";


const n = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const money = (value, lang) => `${formatInteger(n(value), lang)} ${lang === "ar" ? "جنيه" : "EGP"}`;
const fmtDate = (value) => value ? (normalizeBusinessDateKey(value) || getBusinessDateKey(value) || "—") : "—";
const fmtRecordDate = (record, fields = ["createdAt"]) => getRecordBusinessDate(record, fields) || "—";
const safeFilePart = (value) => String(value || "all-branches").replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 60);

function readExchangeMethodAmounts(record) {
  if (record?.cashInByMethod || record?.cashOutByMethod) {
    return {
      cashInByMethod: record.cashInByMethod || { cash: 0, visa: 0, instapay: 0 },
      cashOutByMethod: record.cashOutByMethod || { cash: 0, visa: 0, instapay: 0 },
    };
  }
  if (record?.cashIn !== undefined || record?.cashOut !== undefined) {
    const method = String(record.settlementMethod || record.method || "cash").trim().toLowerCase();
    const cashInByMethod = { cash: 0, visa: 0, instapay: 0 };
    const cashOutByMethod = { cash: 0, visa: 0, instapay: 0 };
    if (EXCHANGE_PAYMENT_METHODS.includes(method)) {
      cashInByMethod[method] = n(record.cashIn);
      cashOutByMethod[method] = n(record.cashOut);
    }
    return { cashInByMethod, cashOutByMethod };
  }
  return getExchangeSettlementAmounts(record);
}

function buildMonthlyPaymentMethods(report, lang) {
  const sales = Array.isArray(report.sales) ? report.sales : [];
  const canonicalExchanges = Array.isArray(report.exchanges) ? report.exchanges : [];
  const canonicalIds = new Set(canonicalExchanges.map((row) => String(row.exchangeId || row.id || "")).filter(Boolean));
  const exchangeRecords = [
    ...canonicalExchanges,
    ...sales.filter((sale) => isExchangeReplacementSale(sale) && (!sale.exchangeId || !canonicalIds.has(String(sale.exchangeId)))),
  ];
  const summary = buildPaymentMethodsSummary(
    sales,
    Array.isArray(report.refunds) ? report.refunds : [],
    exchangeRecords,
    getReturnAmount
  );
  const names = lang === "ar"
    ? { cash: "كاش", visa: "فيزا", instapay: "إنستاباي" }
    : { cash: "Cash", visa: "Visa", instapay: "InstaPay" };
  return {
    ...summary,
    rows: summary.rows.map((row) => ({ ...row, method: names[row.key] || row.key })),
  };
}

function buildMonthlyExchangeRows(report) {
  const canonical = Array.isArray(report.exchanges) ? report.exchanges : [];
  const canonicalIds = new Set(canonical.map((row) => String(row.exchangeId || row.id || "")).filter(Boolean));
  const seen = new Set(canonicalIds);
  const legacyRows = (report.sales || []).filter((sale) => {
    if (!isExchangeReplacementSale(sale)) return false;
    const key = String(sale.exchangeId || sale.id || "");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [...canonical, ...legacyRows];
}

const ENUM_LABELS = {
  status: {
    completed: ["مكتملة", "Completed"], complete: ["مكتمل", "Complete"],
    cancelled: ["ملغاة", "Cancelled"], canceled: ["ملغاة", "Canceled"],
    pending: ["قيد الانتظار", "Pending"], approved: ["تمت الموافقة", "Approved"],
    rejected: ["مرفوض", "Rejected"], active: ["نشط", "Active"], inactive: ["غير نشط", "Inactive"],
    closed: ["مقفولة", "Closed"], reopened: ["أعيد فتحها", "Reopened"],
    matched: ["مطابق", "Matched"], over: ["زيادة", "Over"], shortage: ["عجز", "Shortage"],
    success: ["ناجح", "Success"], error: ["فشل", "Error"], failed: ["فشل", "Failed"],
  },
  paymentMethod: {
    cash: ["نقدي", "Cash"], visa: ["فيزا", "Visa"], instapay: ["إنستاباي", "InstaPay"],
    mixed: ["دفع مقسّم", "Split payment"], exchange: ["استبدال", "Exchange"],
  },
  unit: {
    ml: ["مل", "ml"], milliliter: ["مل", "milliliter"], milliliters: ["مل", "milliliters"],
    pcs: ["قطعة", "pcs"], piece: ["قطعة", "piece"], pieces: ["قطعة", "pieces"],
  },
  direction: { in: ["وارد", "In"], out: ["صادر", "Out"], incoming: ["وارد", "Incoming"], outgoing: ["صادر", "Outgoing"] },
  movement: {
    purchase: ["شراء", "Purchase"], sale: ["بيع", "Sale"], return: ["مرتجع", "Return"],
    refund: ["استرجاع", "Refund"], transfer: ["تحويل", "Transfer"], adjustment: ["تسوية", "Adjustment"],
    waste: ["هالك", "Waste"],
  },
  role: {
    owner: ["مالك النظام", "Owner"], sales: ["سيلز", "Sales"],
    manager: ["مدير فرع", "Branch Manager"], branch_manager: ["مدير فرع", "Branch Manager"],
    supervisor: ["مشرف", "Supervisor"], assistant_manager: ["مساعد مدير", "Assistant Manager"],
  },
  severity: { info: ["معلومات", "Info"], warning: ["تحذير", "Warning"], danger: ["خطر", "Danger"], critical: ["حرج", "Critical"] },
  productType: { oil: ["زيت", "Oil"], raw_oil: ["زيت خام", "Raw oil"], container: ["عبوة", "Container"], original: ["منتج أصلي", "Original product"], product: ["منتج", "Product"], packaging: ["تغليف", "Packaging"], ready: ["منتج جاهز", "Ready product"], other: ["أخرى", "Other"] },
  adjustType: { increase: ["زيادة", "Increase"], decrease: ["نقص", "Decrease"], add: ["إضافة", "Add"], remove: ["خصم", "Remove"] },
  wasteType: { expired: ["منتهي الصلاحية", "Expired"], damaged: ["تالف", "Damaged"], broken: ["مكسور", "Broken"], other: ["أخرى", "Other"] },
  action: {
    create_invoice: ["إنشاء فاتورة", "Create invoice"], cancel_invoice: ["إلغاء فاتورة", "Cancel invoice"], partial_refund: ["استرجاع جزئي", "Partial refund"], return_resale: ["مرتجع وإعادة بيع", "Return and resale"],
    create_user: ["إنشاء مستخدم", "Create user"], update_user: ["تعديل مستخدم", "Update user"], delete_user: ["حذف مستخدم", "Delete user"], toggle_user_status: ["تغيير حالة المستخدم", "Toggle user status"],
    create_product: ["إنشاء منتج", "Create product"], update_product: ["تعديل منتج", "Update product"], archive_product: ["أرشفة منتج", "Archive product"], restore_product: ["استعادة منتج", "Restore product"],
    create_purchase: ["إضافة مشتريات", "Create purchase"], undo_purchase: ["التراجع عن المشتريات", "Undo purchase"], transfer_stock: ["تحويل مخزون", "Transfer stock"], create_transfer_request: ["إنشاء طلب تحويل", "Create transfer request"],
    approve_transfer_request: ["الموافقة على طلب تحويل", "Approve transfer request"], reject_transfer_request: ["رفض طلب تحويل", "Reject transfer request"], adjust_stock: ["تعديل المخزون", "Adjust stock"],
    create_expense: ["إضافة مصروف", "Create expense"], create_loan: ["إضافة سلفة", "Create loan"], create_bonus: ["إضافة حافز", "Create bonus"],
    login_success: ["تسجيل دخول", "Login success"], login_failed: ["فشل تسجيل الدخول", "Login failed"], logout: ["تسجيل خروج", "Logout"],
    create_branch_treasury_expense: ["إضافة مصروف عام للخزنة", "Add Branch Treasury Expense"],
    create_branch_treasury_transfer: ["تسييل بين حسابات الفرع", "Transfer Between Branch Accounts"],
    reverse_branch_treasury_movement: ["عكس حركة خزنة", "Reverse Treasury Movement"],
    backfill_branch_treasury_closings: ["ترحيل التقفيلات السابقة للخزنة", "Backfill Previous Daily Closings"],
  },
  module: {
    auth: ["تسجيل الدخول", "Authentication"], users: ["المستخدمون", "Users"], customers: ["العملاء", "Customers"], sales: ["المبيعات", "Sales"],
    returns: ["المرتجعات", "Returns"], inventory: ["المخزون", "Inventory"], products: ["المنتجات", "Products"], pricing: ["التسعير", "Pricing"],
    purchases: ["المشتريات", "Purchases"], expenses: ["المصروفات", "Expenses"], waste: ["الهالك", "Waste"], branches: ["الفروع", "Branches"],
    daily_closing: ["التقفيل اليومي", "Daily closing"], branch_treasury: ["الخزنة والحسابات", "Branch Treasury"],
    reports: ["التقارير", "Reports"], operations: ["العمليات", "Operations"], settings: ["الإعدادات", "Settings"], system: ["النظام", "System"],
  },
};

function enumLabel(value, kind, lang) {
  if (value === null || value === undefined || value === "") return value ?? "";
  const key = String(value).trim().toLowerCase().replace(/[ -]+/g, "_");
  const pair = ENUM_LABELS[kind]?.[key];
  return pair ? pair[lang === "ar" ? 0 : 1] : value;
}

function getCombinedBonusRows(report) {
  const employeeRows = Array.isArray(report?.bonusRows) ? report.bonusRows : [];
  const branchRows = Array.isArray(report?.branchDailyBonusRows)
    ? report.branchDailyBonusRows
    : Array.isArray(report?.branchDailyTargets)
      ? report.branchDailyTargets
      : Array.isArray(report?.branchDailyTargets?.rows)
        ? report.branchDailyTargets.rows
        : [];
  return [
    ...employeeRows.map((row) => ({ ...row, bonusType: row.bonusType || "employee" })),
    ...branchRows.map((row) => ({ ...row, bonusType: "branch_daily", employeeId: null, employeeName: null })),
  ];
}

function createWorkbookSheets(report, lang, branchName) {
  const ar = lang === "ar";
  const t = (a, e) => ar ? a : e;
  const paymentSummary = buildMonthlyPaymentMethods(report, lang);
  const paymentMethods = paymentSummary.rows.map((row) => ({
    [t("طريقة الدفع", "Payment method")]: row.method,
    [t("المبيعات العادية", "Ordinary sales")]: row.ordinarySales,
    [t("فرق الاستبدال المحصّل", "Exchange difference collected")]: row.exchangeCollected,
    [t("فرق الاستبدال المردود", "Exchange difference refunded")]: row.exchangeRefunded,
    [t("المرتجعات العادية", "Ordinary refunds")]: row.ordinaryRefunds,
    [t("إجمالي التحصيل", "Total collected")]: row.totalCollected,
    [t("إجمالي المردود", "Total refunded")]: row.totalRefunded,
    [t("الصافي", "Net")]: row.net,
  }));
  const exchangeRows = buildMonthlyExchangeRows(report).map((row) => {
    const amounts = readExchangeMethodAmounts(row);
    const settlement = row.settlement || row.exchangeSettlement || {};
    const method = String(settlement.method || settlement.paymentMethod || row.settlementMethod || "cash").toLowerCase();
    return {
      [t("رقم الاستبدال", "Exchange ID")]: row.exchangeId || row.id || "",
      [t("رقم الفاتورة الأصلية", "Source invoice")]: row.sourceInvoiceNumber || row.invoiceNumber || row.sourceInvoiceId || "",
      [t("فاتورة البديل", "Replacement invoice")]: row.replacementInvoiceNumber || "",
      [t("تاريخ العملية", "Operation date")]: fmtRecordDate(row, ["businessDate", "createdAt"]),
      [t("قيمة المرتجع", "Returned-item credit")]: n(row.returnAmount ?? row.returnCredit),
      [t("قيمة البديل", "Replacement value")]: n(row.replacementAmount ?? row.replacementValue ?? row.total),
      [t("طريقة التسوية", "Settlement method")]: enumLabel(method, "paymentMethod", lang),
      [t("فرق محصّل كاش", "Cash difference collected")]: n(amounts.cashInByMethod?.cash),
      [t("فرق محصّل فيزا", "Visa difference collected")]: n(amounts.cashInByMethod?.visa),
      [t("فرق محصّل إنستاباي", "InstaPay difference collected")]: n(amounts.cashInByMethod?.instapay),
      [t("فرق مردود كاش", "Cash difference refunded")]: n(amounts.cashOutByMethod?.cash),
      [t("فرق مردود فيزا", "Visa difference refunded")]: n(amounts.cashOutByMethod?.visa),
      [t("فرق مردود إنستاباي", "InstaPay difference refunded")]: n(amounts.cashOutByMethod?.instapay),
    };
  });
  const summary = [
    [t("الشهر", "Month"), report.month],
    [t("النطاق", "Scope"), branchName],
    [t("إجمالي المبيعات", "Gross sales"), n(report.grossSales)],
    [t("المرتجعات", "Refunds"), n(report.refundTotal)],
    [t("صافي المبيعات", "Net sales"), n(report.netSales)],
    [t("إجمالي التحصيل", "Total collected"), paymentSummary.totalCollected],
    [t("إجمالي فروق الاستبدال المحصلة", "Exchange differences collected"), paymentSummary.rows.reduce((sum, row) => sum + row.exchangeCollected, 0)],
    [t("إجمالي فروق الاستبدال المردودة", "Exchange differences refunded"), paymentSummary.rows.reduce((sum, row) => sum + row.exchangeRefunded, 0)],
    [t("صافي التحصيل", "Net collected"), paymentSummary.net],
    [t("عدد الفواتير", "Completed invoices"), n(report.invoicesCount)],
    [t("متوسط الفاتورة", "Average invoice"), n(report.averageInvoice)],
    [t("القطع المباعة صافيًا", "Net pieces sold"), n(report.soldPieces)],
    [t("زيوت بالمليلتر صافيًا", "Net oil ml sold"), n(report.soldMl)],
    [t("المصروفات", "Expenses"), n(report.expenseTotal)],
    [t("السلف", "Loans"), n(report.loanTotal)],
    [t("الحوافز", "Bonuses"), n(report.bonusTotal)],
    [t("عمليات المشتريات", "Purchase operations"), n(report.purchaseCount)],
    [t("كميات المشتريات", "Purchased quantity"), n(report.purchaseQuantity)],
    [t("حركات المخزون", "Stock movements"), n(report.stockMovementCount)],
    [t("عمليات الهالك", "Waste operations"), n(report.wasteCount)],
    [t("كمية الهالك", "Waste quantity"), n(report.wasteQuantity)],
    [t("التحويلات المنفذة", "Completed transfers"), n(report.transferCount)],
    [t("طلبات التحويل", "Transfer requests"), n(report.transferRequestCount)],
    [t("عمليات تعديل المخزون", "Stock adjustments"), n(report.adjustmentCount)],
    [t("التقفيلات المكتملة", "Completed closings"), n(report.closingCount)],
    [t("التقفيلات بفروق", "Closings with differences"), n(report.closingMismatches)],
    [t("إجمالي فروق المدفوعات", "Total absolute payment variances"), n(report.closingDifference)],
    [t("ملاحظة الربحية", "Profitability note"), t("لا يتم احتساب صافي الربح لعدم اكتمال بيانات تكلفة الشراء وتكلفة المرتجعات لكل صنف.", "Net profit is not calculated because purchase cost and returned-item cost data are incomplete.")],
  ];

  const salesByBranch = report.salesByBranch.map((row, index) => ({
    [t("الترتيب", "Rank")]: index + 1,
    [t("الفرع", "Branch")]: row.name,
    [t("صافي المبيعات", "Net sales")]: n(row.amount),
    [t("عدد الفواتير", "Invoices")]: n(row.count),
  }));
  const salesByEmployee = report.salesByEmployee.map((row, index) => ({
    [t("الترتيب", "Rank")]: index + 1,
    [t("السيلز", "Salesperson")]: row.name,
    [t("الفرع", "Branch")]: row.branchName,
    [t("صافي المبيعات", "Net sales")]: n(row.amount),
    [t("عدد الفواتير", "Invoices")]: n(row.count),
  }));
  const topProducts = report.topProducts.map((row, index) => ({
    [t("الترتيب", "Rank")]: index + 1,
    [t("المنتج", "Product")]: row.name,
    [t("قيمة المبيعات الصافية", "Net sales")]: n(row.amount),
    [t("القطع", "Pieces")]: n(row.pieces),
    [t("المليلتر", "Milliliters")]: n(row.ml),
  }));
  const invoices = report.sales.map((row) => ({
    [t("التاريخ", "Date")]: fmtRecordDate(row, ["saleDate", "createdAt"]),
    [t("رقم الفاتورة", "Invoice")]: row.invoiceNumber || row.id,
    [t("الفرع", "Branch")]: row.branchName || "",
    [t("السيلز", "Salesperson")]: row.employeeName || "",
    [t("طريقة الدفع", "Payment method")]: enumLabel(row.paymentMethod, "paymentMethod", lang),
    [t("الإجمالي", "Total")]: n(row.total ?? row.finalTotal ?? row.netTotal),
    [t("الحالة", "Status")]: enumLabel(row.status || "completed", "status", lang),
  }));
  const invoiceLines = (report.saleLineRows || []).map((row) => ({
    [t("تاريخ البيع", "Sale date")]: fmtDate(row.businessDate),
    [t("رقم الفاتورة", "Invoice")]: row.invoiceNumber,
    [t("الفرع", "Branch")]: row.branchName,
    [t("السيلز", "Salesperson")]: row.employeeName,
    [t("المنتج", "Product")]: row.productName,
    [t("كود المنتج", "Product ID")]: row.productId,
    [t("الكمية", "Quantity")]: n(row.quantity),
    [t("الوحدة", "Unit")]: enumLabel(row.unit, "unit", lang),
    [t("القيمة الموزعة بعد الخصم", "Allocated net line value")]: n(row.netLineAmount),
    [t("طريقة الدفع", "Payment method")]: enumLabel(row.paymentMethod, "paymentMethod", lang),
  }));
  const refunds = report.refunds.map((row) => ({
    [t("تاريخ المرتجع", "Refund date")]: fmtRecordDate(row, ["refundDate", "createdAt"]),
    [t("رقم الفاتورة", "Invoice")]: row.invoiceId || row.invoiceDocId || "",
    [t("المنتج", "Product")]: row.productName || "",
    [t("الفرع", "Branch")]: row.branchName || "",
    [t("السيلز الأصلي", "Original salesperson")]: row.employeeName || "",
    [t("الكمية", "Quantity")]: n(row.quantity),
    [t("قيمة المرتجع", "Refund amount")]: n(row.price),
    [t("طريقة رد المبلغ", "Refund method")]: enumLabel(row.refundPaymentMethod, "paymentMethod", lang),
  }));
  const expenses = report.expenseRows.map((row) => ({
    [t("التاريخ", "Date")]: fmtRecordDate(row),
    [t("الفرع", "Branch")]: row.branchName || row.branchId || "",
    [t("التصنيف", "Category")]: row.category || "",
    [t("المبلغ", "Amount")]: n(row.amount),
    [t("ملاحظات", "Notes")]: row.note || "",
  }));
  const loans = report.loanRows.map((row) => ({
    [t("التاريخ", "Date")]: fmtRecordDate(row),
    [t("الفرع", "Branch")]: row.branchName || row.branchId || "",
    [t("الموظف", "Employee")]: row.employeeName || "",
    [t("المبلغ", "Amount")]: n(row.amount),
    [t("ملاحظات", "Notes")]: row.note || "",
  }));
  const bonuses = getCombinedBonusRows(report).map((row) => ({
    [t("النوع", "Type")]: row.bonusType === "branch_daily" ? t("بونص الفرع اليومي", "Branch daily bonus") : t("حافز موظف", "Employee bonus"),
    [t("التاريخ", "Date")]: fmtRecordDate(row),
    [t("الفرع", "Branch")]: row.branchName || row.branchId || "",
    [t("الموظف", "Employee")]: row.employeeName || "—",
    [t("المبلغ", "Amount")]: n(row.amount),
    [t("ملاحظات", "Notes")]: row.note || "",
  }));
  const stock = report.stockRows.map((row) => ({
    [t("التاريخ", "Date")]: fmtRecordDate(row),
    [t("الفرع", "Branch")]: row.branchName || row.branchId || "",
    [t("المنتج", "Product")]: row.productName || row.productId || "",
    [t("نوع الحركة", "Movement")]: enumLabel(row.movementType || row.type || row.direction, "movement", lang),
    [t("الاتجاه", "Direction")]: enumLabel(row.direction, "direction", lang),
    [t("الوحدة", "Unit")]: enumLabel(row.unit, "unit", lang),
    [t("الكمية", "Quantity")]: n(row.quantity),
  }));
  const purchases = report.purchaseRows.map((row) => ({
    [t("التاريخ", "Date")]: fmtRecordDate(row),
    [t("الفرع", "Branch")]: row.branchName || row.branchId || "",
    [t("المستخدم", "User")]: row.userName || "",
    [t("عدد الأصناف", "Line items")]: (row.items || []).length,
    [t("إجمالي الكمية", "Total quantity")]: (row.items || []).reduce((sum, item) => sum + n(item.quantity), 0),
    [t("تم التراجع", "Undone")]: row.undone ? t("نعم", "Yes") : t("لا", "No"),
  }));
  const purchaseLines = (report.purchaseLineRows || []).map((row) => ({
    [t("تاريخ الشراء", "Purchase date")]: fmtRecordDate(row),
    [t("رقم العملية", "Purchase operation")]: row.purchaseId,
    [t("الفرع", "Branch")]: row.branchName,
    [t("المستخدم", "User")]: row.userName,
    [t("المنتج", "Product")]: row.productName,
    [t("كود المنتج", "Product ID")]: row.productId,
    [t("الكمية", "Quantity")]: n(row.quantity),
    [t("الوحدة", "Unit")]: enumLabel(row.unit, "unit", lang),
  }));
  const waste = report.wasteRows.map((row) => ({
    [t("التاريخ", "Date")]: fmtRecordDate(row),
    [t("الفرع", "Branch")]: row.branchName || "",
    [t("المنتج", "Product")]: row.productName || row.productId || "",
    [t("نوع الهالك", "Waste type")]: row.wasteType || "",
    [t("الكمية", "Quantity")]: n(row.quantity),
    [t("ملاحظات", "Notes")]: row.note || "",
    [t("منفذ العملية", "User ID")]: row.userId || "",
    [t("رقم عملية الهالك", "Waste operation")]: row.wasteOperationId || "",
  }));
  const adjustments = report.adjustmentRows.map((row) => ({
    [t("التاريخ", "Date")]: fmtRecordDate(row),
    [t("الفرع", "Branch")]: row.branchName || row.branchId || "",
    [t("المنتج", "Product")]: row.productName || row.productId || "",
    [t("نوع التعديل", "Adjustment type")]: row.adjustType || "",
    [t("الكمية", "Quantity")]: n(row.qty),
    [t("السبب", "Reason")]: row.reason || "",
    [t("المستخدم", "User")]: row.user || "",
    [t("معكوس", "Reversed")]: row.reversed ? t("نعم", "Yes") : t("لا", "No"),
  }));
  const lowStock = report.lowStock.map((row) => ({
    [t("الفرع", "Branch")]: row.branchName || "",
    [t("المنتج", "Product")]: row.name || "",
    [t("الكمية الحالية", "Current quantity")]: n(row.quantity),
    [t("حد التنبيه", "Threshold")]: n(row.threshold),
    [t("نوع المنتج", "Product type")]: enumLabel(row.productType, "productType", lang),
    [t("نوع اللقطة", "Snapshot type")]: t("رصيد حالي وقت التصدير", "Current at export time"),
  }));
  const transfers = report.transferRows.map((row) => ({
    [t("التاريخ", "Date")]: fmtRecordDate(row, ["transferDate", "createdAt"]),
    [t("من فرع", "From branch")]: row.fromBranchName || row.fromBranch || "",
    [t("إلى فرع", "To branch")]: row.toBranchName || row.toBranch || "",
    [t("المنتج", "Product")]: row.productId || "",
    [t("الكمية", "Quantity")]: n(row.qty),
    [t("المستخدم", "User")]: row.user || "",
    [t("معكوس", "Reversed")]: row.reversed ? t("نعم", "Yes") : t("لا", "No"),
  }));
  const transferRequests = (report.transferRequestRows || []).map((row) => ({
    [t("تاريخ الطلب", "Requested at")]: fmtRecordDate(row, ["createdAt", "requestedAt"]),
    [t("من فرع", "From branch")]: row.fromBranchName || row.fromBranch || "",
    [t("إلى فرع", "To branch")]: row.toBranchName || row.toBranch || "",
    [t("المنتج", "Product")]: row.productName || row.productId || "",
    [t("الكمية", "Quantity")]: n(row.qty),
    [t("طالب التحويل", "Requested by")]: row.requestedByName || "",
    [t("الدور", "Requester role")]: enumLabel(row.requestedByRole, "role", lang),
    [t("الحالة", "Status")]: enumLabel(row.status, "status", lang),
    [t("تمت الموافقة بواسطة", "Approved by")]: row.approvedByName || "",
    [t("سبب الرفض", "Rejection reason")]: row.rejectionNote || "",
  }));
  const closings = report.closingRows.map((row) => ({
    [t("التاريخ", "Date")]: fmtRecordDate(row),
    [t("الفرع", "Branch")]: row.branchName || "",
    [t("الفواتير", "Invoices")]: n(row.invoices),
    [t("المبيعات", "Sales")]: n(row.totalSales),
    [t("الكاش المتوقع", "Expected cash")]: n(row.expectedCash),
    [t("الكاش الفعلي", "Actual cash")]: n(row.actualCash),
    [t("فرق الكاش", "Cash variance")]: n(row.difference),
    [t("فرق الفيزا", "Visa variance")]: n(row.visaDifference),
    [t("فرق إنستاباي", "Instapay variance")]: n(row.instapayDifference),
    [t("الحالة", "Status")]: row.allPaymentsMatched ? t("مطابق", "Matched") : t("مراجعة", "Review"),
  }));
  const targetsBranches = report.branchPerformance.map((row, index) => ({
    [t("الترتيب", "Rank")]: index + 1,
    [t("الفرع", "Branch")]: row.name,
    [t("التارجت", "Target")]: n(row.targetAmount),
    [t("المحقق", "Actual")]: n(row.actualAmount),
    [t("نسبة التحقيق", "Achievement %")]: row.amountAchievement == null ? "" : n(row.amountAchievement),
  }));
  const targetsEmployees = report.employeePerformance.map((row, index) => ({
    [t("الترتيب", "Rank")]: index + 1,
    [t("الموظف", "Employee")]: row.name,
    [t("الفرع", "Branch")]: row.branchName,
    [t("التارجت", "Target")]: n(row.targetAmount),
    [t("المحقق", "Actual")]: n(row.actualAmount),
    [t("نسبة التحقيق", "Achievement %")]: row.amountAchievement == null ? "" : n(row.amountAchievement),
    [t("القطع", "Pieces")]: n(row.actualUnits),
  }));
  const logs = report.logs.map((row) => ({
    [t("التاريخ", "Timestamp")]: fmtRecordDate(row),
    [t("الإجراء", "Action")]: enumLabel(row.action, "action", lang),
    [t("القسم", "Module")]: enumLabel(row.module, "module", lang),
    [t("المستخدم", "User")]: row.performedByName || "",
    [t("الفرع", "Branch")]: row.branchName || "",
    [t("الحالة", "Status")]: enumLabel(row.status, "status", lang),
    [t("الخطورة", "Severity")]: enumLabel(row.severity, "severity", lang),
    [t("مصدر السجل", "Record source")]: row.source === "cloud_function" ? t("موثق بالخادم", "Backend recorded") : ["client_callable", "client_reported"].includes(row.source) ? t("بلاغ من التطبيق", "Client reported") : t("قديم / غير محدد", "Legacy / unknown"),
  }));

  return [
    { name: t("ملخص الشهر", "Monthly Summary"), rows: summary.map(([metric, value]) => ({ [t("المؤشر", "Metric")]: metric, [t("القيمة", "Value")]: value })) },
    { name: t("مبيعات الفروع", "Branch Sales"), rows: salesByBranch },
    { name: t("أداء السيلز", "Sales Team"), rows: salesByEmployee },
    { name: t("المنتجات", "Products"), rows: topProducts },
    { name: t("الفواتير", "Invoices"), rows: invoices },
    { name: t("طرق الدفع", "Payment Methods"), rows: paymentMethods },
    { name: t("الاستبدالات", "Exchanges"), rows: exchangeRows },
    { name: t("تفاصيل أصناف الفواتير", "Invoice Lines"), rows: invoiceLines },
    { name: t("المرتجعات", "Refunds"), rows: refunds },
    { name: t("المصروفات", "Expenses"), rows: expenses },
    { name: t("السلف", "Loans"), rows: loans },
    { name: t("الحوافز", "Bonuses"), rows: bonuses },
    { name: t("حركة المخزون", "Stock Ledger"), rows: stock },
    { name: t("المشتريات", "Purchases"), rows: purchases },
    { name: t("أصناف المشتريات", "Purchase Lines"), rows: purchaseLines },
    { name: t("الهالك", "Waste"), rows: waste },
    { name: t("تعديلات المخزون", "Adjustments"), rows: adjustments },
    { name: t("مخزون منخفض حاليًا", "Current Low Stock"), rows: lowStock },
    { name: t("التحويلات", "Transfers"), rows: transfers },
    { name: t("طلبات التحويل", "Transfer Requests"), rows: transferRequests },
    { name: t("التقفيلات", "Daily Closings"), rows: closings },
    { name: t("تارجت الفروع", "Branch Targets"), rows: targetsBranches },
    { name: t("تارجت السيلز", "Sales Targets"), rows: targetsEmployees },
    { name: t("سجل النظام", "System Activity"), rows: logs },
  ];
}

export async function exportMonthlyReportExcel(report, { lang = "ar", month, branchName = "" } = {}) {
  const { createExcelWorkbook, addJsonWorksheet, downloadExcelWorkbook } =
    await import("../../../utils/excelExport");
  const workbook = createExcelWorkbook();
  const sheets = createWorkbookSheets(report, lang, branchName);

  sheets.forEach(({ name, rows }) => {
    addJsonWorksheet(workbook, name, rows, {
      emptyMessage: lang === "ar" ? "لا توجد بيانات" : "No data",
      rightToLeft: lang === "ar",
    });
  });

  return downloadExcelWorkbook(
    workbook,
    `APS_Monthly_Report_${month}_${safeFilePart(branchName)}`
  );
}

export async function exportMonthlyReportPDF(report, { lang = "ar", month, branchName = "" } = {}) {
  const [jsPdfModule, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const JsPDF = jsPdfModule.jsPDF || jsPdfModule.default;
  const autoTable = autoTableModule.default || autoTableModule.autoTable;
  const ar = lang === "ar";
  const t = (a, e) => ar ? a : e;
  const paymentSummary = buildMonthlyPaymentMethods(report, lang);
  const exchangeRows = buildMonthlyExchangeRows(report);
  const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  if (ar) {
    const { registerAmiriFont } = await import("../../../utils/registerAmiriFont");
    await registerAmiriFont(doc);
  }
  const pageWidth = doc.internal.pageSize.getWidth();
  const textAlign = ar ? "right" : "left";
  const textX = ar ? pageWidth - 14 : 14;
  const font = ar ? "Amiri-Regular" : "helvetica";
  doc.setFont(font, "normal");
  doc.setLanguage(ar ? "ar" : "en");
  doc.setTextColor(122, 54, 9);
  doc.setFontSize(20);
  doc.text(t("التقرير الشهري الشامل", "Monthly Business Report"), textX, 17, { align: textAlign });
  doc.setTextColor(75, 85, 99);
  doc.setFontSize(10);
  doc.text(`${t("الفترة", "Period")}: ${month}    ${t("النطاق", "Scope")}: ${branchName || t("كل الفروع", "All branches")}`, textX, 25, { align: textAlign });
  doc.setDrawColor(233, 228, 218);
  doc.line(14, 30, pageWidth - 14, 30);

  const summaryRows = [
    [t("إجمالي المبيعات", "Gross sales"), money(report.grossSales, lang)],
    [t("المرتجعات", "Refunds"), money(report.refundTotal, lang)],
    [t("صافي المبيعات", "Net sales"), money(report.netSales, lang)],
    [t("إجمالي التحصيل", "Total collected"), money(paymentSummary.totalCollected, lang)],
    [t("فروق الاستبدال المحصلة", "Exchange differences collected"), money(paymentSummary.rows.reduce((sum, row) => sum + row.exchangeCollected, 0), lang)],
    [t("فروق الاستبدال المردودة", "Exchange differences refunded"), money(paymentSummary.rows.reduce((sum, row) => sum + row.exchangeRefunded, 0), lang)],
    [t("صافي التحصيل", "Net collected"), money(paymentSummary.net, lang)],
    [t("الفواتير", "Invoices"), formatInteger(report.invoicesCount, lang)],
    [t("متوسط الفاتورة", "Average invoice"), money(report.averageInvoice, lang)],
    [t("المصروفات", "Expenses"), money(report.expenseTotal, lang)],
    [t("السلف", "Loans"), money(report.loanTotal, lang)],
    [t("الحوافز", "Bonuses"), money(report.bonusTotal, lang)],
    [t("القطع المباعة", "Net pieces sold"), formatInteger(report.soldPieces, lang)],
    [t("الزيوت بالمليلتر", "Net oil ml"), formatInteger(report.soldMl, lang)],
    [t("إجمالي فروق المدفوعات", "Absolute payment variances"), money(report.closingDifference, lang)],
    [t("تكلفة المشتريات", "Purchase cost"), t("غير متاحة في السجلات الحالية", "Not stored in current purchase records")],
    [t("صافي الربح", "Net profit"), t("غير محسوب لعدم اكتمال تكلفة الشراء والمرتجعات", "Not calculated; purchase and return costs are incomplete")],
  ];
  autoTable(doc, {
    startY: 36,
    head: [[t("المؤشر", "Metric"), t("القيمة", "Value")]],
    body: summaryRows,
    theme: "grid",
    styles: { font, fontSize: 9, cellPadding: 3, halign: textAlign, textColor: [32, 40, 51], lineColor: [233, 228, 218] },
    headStyles: { fillColor: [122, 54, 9], textColor: [255, 255, 255], font, halign: textAlign },
    margin: { left: 14, right: 14 },
  });

  const addTable = (title, head, body) => {
    doc.addPage("a4", "landscape");
    doc.setFont(font, "normal");
    doc.setFontSize(16);
    doc.setTextColor(122, 54, 9);
    doc.text(title, textX, 16, { align: textAlign });
    autoTable(doc, {
      startY: 23,
      head: [head],
      body: body.length
        ? body.map((row) => row.map((value, index) => {
            const heading = String(head[index] || "");
            const identifierColumn = /(\b(invoice|exchange|purchase|product|source|replacement|transaction|request)\b|رقم|عملية الشراء|المنتج|التاريخ|date)/i.test(heading);
            return typeof value === "number" && Number.isFinite(value) && !identifierColumn
              ? formatInteger(value, lang)
              : value;
          }))
        : [[t("لا توجد بيانات", "No data")]],
      theme: "grid",
      styles: { font, fontSize: 8, cellPadding: 2.5, halign: textAlign, textColor: [32, 40, 51], lineColor: [233, 228, 218], overflow: "linebreak" },
      headStyles: { fillColor: [122, 54, 9], textColor: [255, 255, 255], font, halign: textAlign },
      alternateRowStyles: { fillColor: [250, 247, 241] },
      margin: { left: 12, right: 12, bottom: 14 },
      didDrawPage: () => {
        doc.setFont(font, "normal");
        doc.setFontSize(8);
        doc.setTextColor(137, 146, 157);
        doc.text(`A Perfume Story · ${month}`, textAlign === "right" ? pageWidth - 12 : 12, doc.internal.pageSize.getHeight() - 6, { align: textAlign });
      },
    });
  };

  addTable(t("أداء الفروع", "Branch Performance"), [t("الترتيب", "Rank"), t("الفرع", "Branch"), t("المبيعات", "Net sales"), t("الفواتير", "Invoices")], report.salesByBranch.map((row, index) => [index + 1, row.name, money(row.amount, lang), row.count]));
  addTable(t("ترتيب السيلز", "Sales Team Ranking"), [t("الترتيب", "Rank"), t("الموظف", "Employee"), t("الفرع", "Branch"), t("المبيعات", "Net sales"), t("الفواتير", "Invoices")], report.salesByEmployee.map((row, index) => [index + 1, row.name, row.branchName, money(row.amount, lang), row.count]));
  addTable(t("التارجت", "Target Achievement"), [t("النوع", "Type"), t("الاسم", "Name"), t("المحقق", "Actual"), t("التارجت", "Target"), t("التحقيق", "Achievement")], [
    ...report.branchPerformance.map((row) => [t("فرع", "Branch"), row.name, money(row.actualAmount, lang), money(row.targetAmount, lang), row.amountAchievement == null ? "—" : `${formatInteger(row.amountAchievement, lang)}%`]),
    ...report.employeePerformance.map((row) => [t("سيلز", "Salesperson"), `${row.name} · ${row.branchName}`, money(row.actualAmount, lang), money(row.targetAmount, lang), row.amountAchievement == null ? "—" : `${formatInteger(row.amountAchievement, lang)}%`]),
  ]);
  addTable(t("طرق الدفع وتسويات الاستبدال", "Payment methods and exchange settlements"), [t("طريقة الدفع", "Payment method"), t("مبيعات عادية", "Ordinary sales"), t("فرق محصل", "Exchange collected"), t("فرق مردود", "Exchange refunded"), t("مرتجعات عادية", "Ordinary refunds"), t("إجمالي التحصيل", "Total collected"), t("إجمالي المردود", "Total refunded"), t("الصافي", "Net")], paymentSummary.rows.map((row) => [row.method, money(row.ordinarySales, lang), money(row.exchangeCollected, lang), money(row.exchangeRefunded, lang), money(row.ordinaryRefunds, lang), money(row.totalCollected, lang), money(row.totalRefunded, lang), money(row.net, lang)]));
  addTable(t("سجل الاستبدالات", "Exchange Register"), [t("الاستبدال", "Exchange"), t("الفاتورة الأصلية", "Source invoice"), t("فاتورة البديل", "Replacement invoice"), t("طريقة التسوية", "Settlement method"), t("فرق محصل كاش", "Cash collected"), t("فرق محصل فيزا", "Visa collected"), t("فرق محصل إنستاباي", "InstaPay collected"), t("فرق مردود كاش", "Cash refunded"), t("فرق مردود فيزا", "Visa refunded"), t("فرق مردود إنستاباي", "InstaPay refunded")], exchangeRows.map((row) => {
    const amounts = readExchangeMethodAmounts(row);
    const settlement = row.settlement || row.exchangeSettlement || {};
    const method = String(settlement.method || settlement.paymentMethod || row.settlementMethod || "cash").toLowerCase();
    return [row.exchangeId || row.id || "", row.sourceInvoiceNumber || row.invoiceNumber || row.sourceInvoiceId || "", row.replacementInvoiceNumber || "", enumLabel(method, "paymentMethod", lang), money(amounts.cashInByMethod?.cash, lang), money(amounts.cashInByMethod?.visa, lang), money(amounts.cashInByMethod?.instapay, lang), money(amounts.cashOutByMethod?.cash, lang), money(amounts.cashOutByMethod?.visa, lang), money(amounts.cashOutByMethod?.instapay, lang)];
  }));
  addTable(t("سجل الفواتير", "Invoice Register"), [t("التاريخ", "Date"), t("رقم الفاتورة", "Invoice"), t("الفرع", "Branch"), t("السيلز", "Salesperson"), t("طريقة الدفع", "Payment"), t("الإجمالي", "Total"), t("الحالة", "Status")], report.sales.map((row) => [fmtRecordDate(row, ["saleDate", "createdAt"]), row.invoiceNumber || row.id || "", row.branchName || "", row.employeeName || "", enumLabel(row.paymentMethod || (Array.isArray(row.payments) ? "mixed" : ""), "paymentMethod", lang), money(row.total ?? row.finalTotal ?? row.netTotal, lang), enumLabel(row.status || "completed", "status", lang)]));
  addTable(t("تفاصيل أصناف الفواتير", "Invoice Line Details"), [t("التاريخ", "Date"), t("الفاتورة", "Invoice"), t("الفرع", "Branch"), t("السيلز", "Salesperson"), t("المنتج", "Product"), t("الكمية", "Qty"), t("الوحدة", "Unit"), t("القيمة", "Net line")], (report.saleLineRows || []).map((row) => [fmtDate(row.businessDate), row.invoiceNumber, row.branchName, row.employeeName, row.productName, row.quantity, enumLabel(row.unit, "unit", lang), money(row.netLineAmount, lang)]));
  addTable(t("سجل المرتجعات", "Refund Register"), [t("التاريخ", "Date"), t("الفاتورة", "Invoice"), t("المنتج", "Product"), t("الفرع", "Branch"), t("السيلز الأصلي", "Original seller"), t("الكمية", "Qty"), t("قيمة المرتجع", "Refund")], report.refunds.map((row) => [fmtRecordDate(row, ["refundDate", "createdAt"]), row.invoiceId || row.invoiceDocId || "", row.productName || "", row.branchName || "", row.employeeName || "", row.quantity, money(row.price, lang)]));
  addTable(t("تفاصيل المصروفات", "Expense Register"), [t("التاريخ", "Date"), t("الفرع", "Branch"), t("التصنيف", "Category"), t("المبلغ", "Amount"), t("ملاحظات", "Notes")], report.expenseRows.map((row) => [fmtRecordDate(row), row.branchName || "", row.category || "", money(row.amount, lang), row.note || ""]));
  addTable(t("السلف والحوافز", "Loans & Bonuses"), [t("النوع", "Type"), t("التاريخ", "Date"), t("الفرع", "Branch"), t("الموظف", "Employee"), t("المبلغ", "Amount")], [
    ...report.loanRows.map((row) => [t("سلفة", "Loan"), fmtRecordDate(row), row.branchName || "", row.employeeName || "", money(row.amount, lang)]),
    ...getCombinedBonusRows(report).map((row) => [row.bonusType === "branch_daily" ? t("بونص الفرع اليومي", "Branch daily bonus") : t("حافز موظف", "Employee bonus"), fmtRecordDate(row), row.branchName || "", row.employeeName || "—", money(row.amount, lang)]),
  ]);
  addTable(t("المصروفات حسب التصنيف", "Expenses by Category"), [t("التصنيف", "Category"), t("القيمة", "Amount")], report.expenseCategories.map((row) => [row.name, money(row.amount, lang)]));
  addTable(t("التقفيلات اليومية", "Daily Closings"), [t("التاريخ", "Date"), t("الفرع", "Branch"), t("الفواتير", "Invoices"), t("المبيعات", "Sales"), t("كاش فعلي", "Actual cash"), t("فرق الكاش", "Cash variance"), t("فرق الفيزا", "Visa variance"), t("فرق إنستاباي", "Instapay variance")], report.closingRows.map((row) => [fmtRecordDate(row), row.branchName || "", row.invoices, money(row.totalSales, lang), money(row.actualCash, lang), money(row.difference, lang), money(row.visaDifference, lang), money(row.instapayDifference, lang)]));
  addTable(t("تفاصيل المشتريات", "Purchase Lines"), [t("التاريخ", "Date"), t("عملية الشراء", "Purchase"), t("الفرع", "Branch"), t("المنتج", "Product"), t("الكمية", "Qty"), t("الوحدة", "Unit")], (report.purchaseLineRows || []).map((row) => [fmtRecordDate(row), row.purchaseId, row.branchName, row.productName, row.quantity, enumLabel(row.unit, "unit", lang)]));
  addTable(t("الهالك", "Waste"), [t("التاريخ", "Date"), t("الفرع", "Branch"), t("المنتج", "Product"), t("النوع", "Type"), t("الكمية", "Qty"), t("ملاحظات", "Notes")], report.wasteRows.map((row) => [fmtRecordDate(row), row.branchName, row.productName, enumLabel(row.wasteType, "wasteType", lang), row.quantity, row.note || ""]));
  addTable(t("تعديلات المخزون", "Stock Adjustments"), [t("التاريخ", "Date"), t("الفرع", "Branch"), t("المنتج", "Product"), t("النوع", "Type"), t("الكمية", "Qty"), t("السبب", "Reason")], report.adjustmentRows.map((row) => [fmtRecordDate(row), row.branchName, row.productName, enumLabel(row.adjustType, "adjustType", lang), row.qty, row.reason || ""]));
  addTable(t("المخزون المنخفض حاليًا", "Current Low Stock Snapshot"), [t("الفرع", "Branch"), t("المنتج", "Product"), t("المتاح", "Available"), t("حد التنبيه", "Threshold")], report.lowStock.map((row) => [row.branchName, row.name, row.quantity, row.threshold]));
  addTable(t("سجل التحويلات", "Transfers"), [t("التاريخ", "Date"), t("من", "From"), t("إلى", "To"), t("المنتج", "Product"), t("الكمية", "Qty"), t("المستخدم", "User")], report.transferRows.map((row) => [fmtRecordDate(row, ["transferDate", "createdAt"]), row.fromBranchName || row.fromBranch, row.toBranchName || row.toBranch, row.productId, row.qty, row.user || ""]));
  addTable(t("طلبات التحويل", "Transfer Requests"), [t("تاريخ الطلب", "Requested at"), t("من فرع", "From"), t("إلى فرع", "To"), t("المنتج", "Product"), t("الكمية", "Qty"), t("طالب التحويل", "Requested by"), t("الحالة", "Status")], (report.transferRequestRows || []).map((row) => [fmtRecordDate(row, ["createdAt", "requestedAt"]), row.fromBranchName || row.fromBranch || "", row.toBranchName || row.toBranch || "", row.productName || row.productId || "", row.qty, row.requestedByName || "", enumLabel(row.status, "status", lang)]));
  addTable(t("سجل نشاط النظام", "System Activity"), [t("التاريخ", "Date"), t("الإجراء", "Action"), t("القسم", "Module"), t("المستخدم", "User"), t("الفرع", "Branch"), t("الحالة", "Status"), t("مصدر السجل", "Source")], report.logs.map((row) => [fmtRecordDate(row), enumLabel(row.action, "action", lang), enumLabel(row.module, "module", lang), row.performedByName || "", row.branchName || "", enumLabel(row.status, "status", lang), row.source === "cloud_function" ? t("موثق بالخادم", "Backend recorded") : ["client_callable", "client_reported"].includes(row.source) ? t("بلاغ من التطبيق", "Client reported") : t("قديم / غير محدد", "Legacy / unknown")]));

  const pages = doc.internal.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont(font, "normal");
    doc.setFontSize(8);
    doc.setTextColor(137, 146, 157);
    doc.text(`${page} / ${pages}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 6, { align: "center" });
  }
  doc.save(`APS_Monthly_Report_${month}_${safeFilePart(branchName)}.pdf`);
}
