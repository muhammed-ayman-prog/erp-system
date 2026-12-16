import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import toast from "./localizedToast";
import { normalizeBusinessDateKey } from "./businessDay";

const EXCEL_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const COLORS = {
  navy: "FF173A5E",
  blue: "FF2F75B5",
  lightBlue: "FFEAF2F8",
  stripe: "FFF5F8FC",
  text: "FF243447",
  muted: "FF64748B",
  border: "FFE2E8F0",
  white: "FFFFFFFF",
};

const AR_HEADERS = {
  id: "معرّف السجل",
  branchId: "معرّف الفرع",
  employeeId: "معرّف الموظف",
  productId: "معرّف المنتج",
  key: "المعرّف المركب",
  from: "من تاريخ",
  to: "إلى تاريخ",
  days: "عدد الأيام",
  name: "الاسم",
  branch: "الفرع",
  branchName: "الفرع",
  employee: "الموظف",
  employeeName: "اسم الموظف",
  product: "المنتج",
  productName: "اسم المنتج",
  invoice: "رقم الفاتورة",
  sales: "المبيعات",
  invoiceId: "رقم الفاتورة",
  invoiceNumber: "رقم الفاتورة",
  date: "التاريخ",
  createdAt: "تاريخ ووقت التسجيل",
  businessDate: "تاريخ العمل",
  grossSales: "إجمالي المبيعات",
  returns: "المرتجعات",
  returnAmount: "قيمة المرتجعات",
  netSales: "صافي المبيعات",
  currentNetSales: "صافي المبيعات الحالية",
  previousNetSales: "صافي مبيعات الفترة السابقة",
  expenses: "المصروفات",
  expenseAmount: "قيمة المصروفات",
  invoices: "عدد الفواتير",
  invoiceCount: "عدد الفواتير",
  averageInvoice: "متوسط الفاتورة",
  previousAverageInvoice: "متوسط الفاتورة بالفترة السابقة",
  currentInvoices: "فواتير الفترة الحالية",
  previousInvoices: "فواتير الفترة السابقة",
  previousInvoiceCount: "عدد فواتير الفترة السابقة",
  target: "المستهدف",
  targetAmount: "قيمة المستهدف",
  achievement: "نسبة تحقيق المستهدف",
  growth: "نسبة النمو",
  salesGrowth: "نمو المبيعات",
  invoiceGrowth: "نمو عدد الفواتير",
  averageInvoiceGrowth: "نمو متوسط الفاتورة",
  hour: "الساعة",
  label: "الفترة",
  peakHour: "ساعة الذروة",
  peakSales: "مبيعات ساعة الذروة",
  quietHour: "أقل ساعة نشاطًا",
  quietSales: "مبيعات أقل ساعة نشاطًا",
  category: "الفئة",
  productKind: "نوع المنتج",
  quantity: "الكمية",
  quantityML: "الكمية (مللي) ",
  unit: "الوحدة",
  outQuantity: "الكمية المنصرفة",
  returnedQuantity: "الكمية المرتجعة للمخزون",
  currentQuantity: "الكمية الحالية بالمخزون",
  usedQuantity: "الكمية المستخدمة",
  averagePerDay: "متوسط الاستخدام اليومي",
  averageDailyUsage: "متوسط الاستخدام اليومي",
  coverageDays: "تغطية المخزون (أيام)",
  sold: "المباع",
  returned: "المرتجع",
  netUsage: "صافي الاستخدام",
  total: "الإجمالي",
  totalCost: "إجمالي التكلفة",
  totalSales: "إجمالي المبيعات شامل فرق الاستبدال",
  amount: "القيمة",
  price: "السعر",
  unitCost: "تكلفة الوحدة",
  cash: "نقدي",
  visa: "فيزا",
  instapay: "إنستاباي",
  status: "الحالة",
  cancellationDetails: "تفاصيل الإلغاء",
  action: "الإجراء",
  module: "القسم",
  by: "بواسطة",
  note: "ملاحظات",
  reason: "السبب",
  type: "النوع",
  adjustType: "نوع التسوية",
  qty: "الكمية",
  before: "الكمية قبل الحركة",
  after: "الكمية بعد الحركة",
  movementSource: "مصدر الحركة",
  movementType: "نوع الحركة",
  referenceId: "رقم المرجع الداخلي",
  invoiceDocId: "معرّف الفاتورة الداخلي",
  invoiceDocID: "معرّف الفاتورة الداخلي",
  wasteOperationId: "معرّف عملية الهالك",
  wasteType: "نوع الهالك",
  userId: "معرّف المستخدم",
  userName: "اسم المستخدم",
  purchaseId: "رقم عملية الشراء الداخلي",
  source: "المصدر",
  direction: "الاتجاه",
  productType: "تصنيف المنتج",
  branches: "الفروع",
  rank: "الترتيب",
  oil: "الزيت",
  container: "العبوة",
  description: "البيان",
  cashBalance: "رصيد الكاش",
  visaBalance: "رصيد الفيزا",
  instapayBalance: "رصيد إنستاباي",
  account: "الحساب",
  openingBalance: "رصيد أول الشهر",
  monthlyChange: "صافي حركة الشهر",
  endingBalance: "رصيد نهاية الشهر",
  // APS_REPORT_EXCEL_HEADERS_PATCH: explicit labels for report export fields.
  ordinarySales: "المبيعات العادية",
  exchangeCount: "عدد عمليات الاستبدال",
  exchangeNetSales: "صافي فرق الاستبدال",
  exchangeCashIn: "فرق الاستبدال المحصّل",
  exchangeCashOut: "فرق الاستبدال المردود",
  bonuses: "إجمالي الحوافز",
  employeeBonuses: "حوافز الموظفين",
  branchDailyBonuses: "حافز الفرع اليومي",
  method: "طريقة الدفع",
  exchangeCollected: "فرق الاستبدال المحصّل",
  exchangeRefunded: "فرق الاستبدال المردود",
  ordinaryRefunds: "المرتجعات العادية",
  totalCollected: "إجمالي التحصيل",
  totalRefunded: "إجمالي المردود",
  net: "الصافي",
  clockHour: "الساعة الفعلية",
  products: "عدد الزيوت",
  soldML: "المباع (مل)",
  rawOilReturnedML: "مرتجع الزيت الخام (مل)",
  wasteML: "الهالك (مل)",
  totalUsedML: "إجمالي الاستخدام (مل)",
  soldPCS: "المباع (قطعة)",
  wastePCS: "هالك العبوات (قطعة)",
  totalUsedPCS: "إجمالي الاستخدام (قطعة)",
};

const EN_HEADERS = {
  id: "Record ID",
  branchId: "Branch ID",
  employeeId: "Employee ID",
  productId: "Product ID",
  key: "Composite Key",
  grossSales: "Gross Sales",
  returnAmount: "Return Amount",
  netSales: "Net Sales",
  expenseAmount: "Expense Amount",
  invoiceCount: "Invoice Count",
  averageInvoice: "Average Invoice",
  targetAmount: "Target Amount",
  achievement: "Target Achievement",
  previousNetSales: "Previous Net Sales",
  invoiceGrowth: "Invoice Growth",
  averageInvoiceGrowth: "Average Invoice Growth",
  sales: "Sales",
  currentQuantity: "Current Quantity",
  usedQuantity: "Used Quantity",
  averagePerDay: "Average Daily Usage",
  coverageDays: "Coverage Days",
  outQuantity: "Issued Quantity",
  returnedQuantity: "Restocked Quantity",
  createdAt: "Created At",
  businessDate: "Business Date",
  wasteOperationId: "Waste Operation ID",
  invoiceDocId: "Invoice Document ID",
  referenceId: "Reference ID",
  cancellationDetails: "Cancellation Details",
  description: "Description",
  cashBalance: "Cash Balance",
  visaBalance: "Visa Balance",
  instapayBalance: "InstaPay Balance",
  account: "Account",
  openingBalance: "Opening Balance",
  monthlyChange: "Net Monthly Change",
  endingBalance: "Month-End Balance",
  // APS_REPORT_EXCEL_HEADERS_PATCH: explicit labels for report export fields.
  ordinarySales: "Ordinary Sales",
  totalSales: "Total Sales Including Exchange Difference",
  exchangeCount: "Exchange Operations",
  exchangeNetSales: "Net Exchange Difference",
  exchangeCashIn: "Exchange Difference Collected",
  exchangeCashOut: "Exchange Difference Refunded",
  bonuses: "Total Bonuses",
  employeeBonuses: "Employee Bonuses",
  branchDailyBonuses: "Branch Daily Bonus",
  method: "Payment Method",
  exchangeCollected: "Exchange Collected",
  exchangeRefunded: "Exchange Refunded",
  ordinaryRefunds: "Ordinary Refunds",
  totalCollected: "Total Collected",
  totalRefunded: "Total Refunded",
  net: "Net",
  clockHour: "Clock Hour",
  products: "Oil Items",
  soldML: "Sold (ML)",
  rawOilReturnedML: "Raw Oil Returned (ML)",
  wasteML: "Oil Waste (ML)",
  totalUsedML: "Total Oil Used (ML)",
  soldPCS: "Sold (PCS)",
  wastePCS: "Container Waste (PCS)",
  totalUsedPCS: "Total Containers Used (PCS)",
};

const MONEY_FIELDS = new Set([
  "grossSales", "returns", "returnAmount", "netSales", "currentNetSales",
  "previousNetSales", "expenses", "expenseAmount", "averageInvoice",
  "previousAverageInvoice", "target", "targetAmount", "total", "totalCost",
  "totalSales", "amount", "price", "unitCost", "cash", "visa", "instapay",
  "peakSales", "quietSales", "sales", "cashBalance", "visaBalance", "instapayBalance", "openingBalance", "monthlyChange", "endingBalance",
]);
const PERCENT_FIELDS = new Set([
  "achievement", "growth", "salesGrowth", "invoiceGrowth", "averageInvoiceGrowth",
]);
const QUANTITY_FIELDS = new Set([
  "quantity", "quantityML", "outQuantity", "returnedQuantity", "currentQuantity",
  "usedQuantity", "averagePerDay", "averageDailyUsage", "coverageDays", "sold",
  "returned", "netUsage", "qty", "before", "after",
]);
const INTEGER_FIELDS = new Set([
  "invoices", "invoiceCount", "currentInvoices", "previousInvoices",
  "previousInvoiceCount", "days", "rank",
]);
const DATE_FIELDS = new Set(["date", "from", "to", "businessDate", "createdAt"]);
const GROWTH_FIELDS = new Set([
  "growth",
  "salesGrowth",
  "invoiceGrowth",
  "averageInvoiceGrowth",
]);
const INTERNAL_ID_FIELDS = new Set([
  "id",
  "branchId",
  "employeeId",
  "productId",
  "key",
  "referenceId",
  "invoiceDocId",
  "invoiceDocID",
  "wasteOperationId",
  "userId",
  "purchaseId",
]);

function currentLanguage(explicitLanguage) {
  if (explicitLanguage === "ar" || explicitLanguage === "en") return explicitLanguage;
  if (typeof document !== "undefined") {
    const language = document.documentElement?.lang || "";
    const direction = document.documentElement?.dir || "";
    if (/^ar(?:-|$)/i.test(language) || direction.toLowerCase() === "rtl") return "ar";
  }
  return "en";
}

function headerLabel(key, lang) {
  const dictionary = lang === "ar" ? AR_HEADERS : EN_HEADERS;
  if (dictionary[key]) return dictionary[key];
  if (lang === "ar") return `حقل غير مترجم (${String(key)})`;
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function normalizeCellValue(value, key, lang = currentLanguage()) {
  if (value === null || value === undefined) {
    if (GROWTH_FIELDS.has(key)) return lang === "ar" ? "جديد" : "New";
    return "";
  }
  if (value instanceof Date) return value;

  if (typeof value?.toDate === "function") return value.toDate();
  if (typeof value === "object" && typeof value.seconds === "number") {
    return new Date(value.seconds * 1000);
  }
  if (typeof value === "string" && DATE_FIELDS.has(key)) {
    const businessDateKey = normalizeBusinessDateKey(value);
    if (businessDateKey) return new Date(`${businessDateKey}T12:00:00.000Z`);
  }
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return value;
}

const AR_PRODUCT_KINDS = {
  oil: "زيت",
  container: "عبوة",
  ready: "منتج جاهز",
  other: "أخرى",
};

const AR_PRODUCT_CATEGORIES = {
  French: "فرنسي",
  "Oriental-A": "شرقي A",
  "Oriental-B": "شرقي B",
  "Oriental-C": "شرقي C",
  Musk: "مسك",
  oil: "زيوت",
  container: "عبوات",
};

const AR_EXPORT_ENUMS = {
  status: {
    completed: "مكتملة", complete: "مكتمل", cancelled: "ملغاة", canceled: "ملغاة",
    pending: "قيد الانتظار", approved: "تمت الموافقة", rejected: "مرفوض",
    active: "نشط", inactive: "غير نشط", closed: "مقفولة", reopened: "أعيد فتحها",
    matched: "مطابق", over: "زيادة", shortage: "عجز", success: "ناجح", error: "فشل", failed: "فشل",
  },
  paymentMethod: { cash: "نقدي", visa: "فيزا", instapay: "إنستاباي", mixed: "دفع مقسّم", exchange: "استبدال" },
  refundPaymentMethod: { cash: "نقدي", visa: "فيزا", instapay: "إنستاباي", mixed: "دفع مقسّم" },
  unit: { ml: "مل", milliliter: "مل", milliliters: "مل", pcs: "قطعة", piece: "قطعة", pieces: "قطعة" },
  direction: { in: "وارد", out: "صادر", incoming: "وارد", outgoing: "صادر" },
  movementType: { purchase: "شراء", sale: "بيع", return: "مرتجع", refund: "استرجاع", transfer: "تحويل", adjustment: "تسوية", waste: "هالك" },
  adjustType: { increase: "زيادة", decrease: "نقص", add: "إضافة", remove: "خصم" },
  wasteType: { expired: "منتهي الصلاحية", damaged: "تالف", broken: "مكسور", other: "أخرى" },
};

function normalizeExportValue(value, key, row, lang) {
  if (key === "achievement") {
    const target = Number(row?.targetAmount ?? row?.target ?? 0);
    // Achievement is undefined when no target exists. Do not export stray
    // text/numeric sentinels as a misleading percentage.
    if (!Number.isFinite(target) || target <= 0 || value === null || value === undefined || value === "") {
      return "—";
    }
  }

  if (lang === "ar") {
    if (key === "productKind" && Object.prototype.hasOwnProperty.call(AR_PRODUCT_KINDS, value)) {
      return AR_PRODUCT_KINDS[value];
    }
    if (key === "type" && Object.prototype.hasOwnProperty.call(AR_PRODUCT_KINDS, value)) {
      return AR_PRODUCT_KINDS[value];
    }
    if (key === "category" && Object.prototype.hasOwnProperty.call(AR_PRODUCT_CATEGORIES, value)) {
      return AR_PRODUCT_CATEGORIES[value];
    }
    const enumMap = AR_EXPORT_ENUMS[key];
    if (enumMap && typeof value === "string") {
      return enumMap[value.trim().toLowerCase()] || value;
    }
  }

  return normalizeCellValue(value, key, lang);
}

function isIdentifierField(key = "") {
  return /(^id$|id$|code$|phone|mobile|barcode|sku|serial|invoice(?:number|no|code)$|account(?:number|no|code)$|date|time|year|month|zip|postal)/i.test(String(key));
}

function numberFormatForKey(key) {
  if (key === "createdAt") return "dd-mmm-yyyy hh:mm";
  if (DATE_FIELDS.has(key)) return "dd-mmm-yyyy";
  if (isIdentifierField(key)) return undefined;
  if (PERCENT_FIELDS.has(key)) return '0"%";[Red]-0"%";-';
  if (MONEY_FIELDS.has(key)) return '#,##0;[Red](#,##0);-';
  if (QUANTITY_FIELDS.has(key) || key === "coverageDays") return "#,##0;[Red](#,##0);-";
  if (INTEGER_FIELDS.has(key)) return "#,##0;[Red](#,##0);-";
  return undefined;
}

function uniqueWorksheetName(workbook, name, index) {
  const cleaned = String(name || `Sheet${index + 1}`)
    .replace(/[\\/?*:[\]]/g, " ")
    .replace(/^'+|'+$/g, "")
    .slice(0, 31)
    .trim();
  const baseName = cleaned || `Sheet${index + 1}`;
  const usedNames = new Set(workbook.worksheets.map((worksheet) => worksheet.name.toLowerCase()));
  let candidate = baseName;
  let suffix = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const ending = `_${suffix}`;
    candidate = `${baseName.slice(0, 31 - ending.length)}${ending}`;
    suffix += 1;
  }
  return candidate;
}

export function createExcelWorkbook() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "A Perfume Story";
  workbook.subject = "Operational performance report";
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.views = [{ x: 0, y: 0, width: 18000, height: 10000 }];
  return workbook;
}

export function addJsonWorksheet(workbook, name, data, options = {}) {
  const lang = options.lang || (typeof options.rightToLeft === "boolean"
    ? (options.rightToLeft ? "ar" : "en")
    : currentLanguage());
  const isArabic = lang === "ar";
  const worksheetIndex = workbook.worksheets.length;
  const worksheet = workbook.addWorksheet(uniqueWorksheetName(workbook, name, worksheetIndex));
  worksheet.views = [{ state: "frozen", xSplit: 0, ySplit: 1, rightToLeft: isArabic }];
  worksheet.properties.defaultRowHeight = 20;
  worksheet.properties.tabColor = { argb: COLORS.blue };
  worksheet.pageSetup = {
    orientation: "landscape",
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.25, right: 0.25, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
  };
  worksheet.pageSetup.printTitlesRow = "1:1";
  worksheet.properties.outlineLevelRow = 1;

  const rows = Array.isArray(data) ? data : [];
  const sourceRows = rows.length
    ? rows
    : [{ note: isArabic ? "لا توجد بيانات خلال الفترة المحددة" : "No data for the selected period" }];
  const columns = [
    ...new Set(sourceRows.flatMap((row) =>
      row && typeof row === "object" && !Array.isArray(row)
        ? Object.keys(row).filter((key) => !INTERNAL_ID_FIELDS.has(key))
        : []
    )),
  ];

  if (!columns.length && sourceRows.some(Array.isArray)) {
    const matrixRows = sourceRows.map((row) =>
      (Array.isArray(row) ? row : [row]).map((value) => normalizeCellValue(value, "value"))
    );
    const columnCount = Math.max(1, ...matrixRows.map((row) => row.length));
    const matrixHeaders = columnCount === 2
      ? (isArabic ? ["البيان", "القيمة"] : ["Item", "Value"])
      : Array.from({ length: columnCount }, (_, index) => `${isArabic ? "عمود" : "Column"} ${index + 1}`);
    worksheet.addRow(matrixHeaders);
    worksheet.addRows(matrixRows);
    for (let columnIndex = 1; columnIndex <= columnCount; columnIndex += 1) {
      const column = worksheet.getColumn(columnIndex);
      const maxLength = Math.max(
        matrixHeaders[columnIndex - 1]?.length || 0,
        ...matrixRows.slice(0, 150).map((row) => String(row[columnIndex - 1] ?? "").length)
      );
      column.width = Math.min(34, Math.max(14, maxLength + 3));
    }
    worksheet.autoFilter = { from: "A1", to: `${worksheet.getColumn(columnCount).letter}${matrixRows.length + 1}` };
    const headerRow = worksheet.getRow(1);
    headerRow.height = 32;
    headerRow.eachCell({ includeEmpty: true }, (cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navy } };
      cell.font = { name: "Aptos", size: 11, bold: true, color: { argb: COLORS.white } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = { bottom: { style: "medium", color: { argb: COLORS.blue } } };
    });
    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return;
      row.height = 22;
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.font = { name: "Aptos", size: 10, color: { argb: COLORS.text } };
        cell.alignment = { horizontal: isArabic ? "right" : "left", vertical: "middle", wrapText: true };
        cell.border = { bottom: { style: "hair", color: { argb: COLORS.border } } };
        if (rowNumber % 2 === 0) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.stripe } };
        if (typeof cell.value === "number") cell.numFmt = "#,##0;[Red](#,##0);-";
      });
    });
    return worksheet;
  }

  if (!columns.length) {
    worksheet.addRow([isArabic ? "لا توجد بيانات" : "No data"]);
    worksheet.getCell("A1").font = { name: "Aptos", size: 10, color: { argb: COLORS.muted }, italic: true };
    return worksheet;
  }

  worksheet.columns = columns.map((key) => {
    const header = headerLabel(key, lang);
    const maxValueLength = Math.max(
      0,
      ...sourceRows.slice(0, 150).map((row) => {
        const value = row?.[key];
        if (value === null || value === undefined) return 0;
        if (value instanceof Date) return 17;
        if (typeof value === "object") return 18;
        return String(value).length;
      })
    );
    const minWidth = isArabic ? 14 : 13;
    const width = Math.min(34, Math.max(minWidth, header.length + 4, Math.min(maxValueLength + 2, 30)));
    const numFmt = numberFormatForKey(key);
    return {
      header,
      key,
      width,
      ...(numFmt ? { style: { numFmt } } : {}),
    };
  });

  worksheet.addRows(sourceRows.map((row) => {
    const source = row && typeof row === "object" && !Array.isArray(row)
      ? row
      : { [columns[0]]: row };
    return Object.fromEntries(columns.map((key) => [key, normalizeExportValue(source[key], key, source, lang)]));
  }));

  const lastColumn = worksheet.getColumn(columns.length).letter;
  worksheet.autoFilter = { from: "A1", to: `${lastColumn}${sourceRows.length + 1}` };
  const headerRow = worksheet.getRow(1);
  headerRow.height = 32;
  headerRow.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navy } };
    cell.font = { name: "Aptos", size: 11, bold: true, color: { argb: COLORS.white } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = { bottom: { style: "medium", color: { argb: COLORS.blue } } };
  });

  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    row.height = 22;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { name: "Aptos", size: 10, color: { argb: COLORS.text } };
      cell.alignment = {
        horizontal: isArabic ? "right" : "left",
        vertical: "middle",
        wrapText: true,
      };
      cell.border = { bottom: { style: "hair", color: { argb: COLORS.border } } };
      const columnKey = columns[cell.col - 1];
      if (typeof cell.value === "number" && !cell.numFmt && !isIdentifierField(columnKey)) {
        cell.numFmt = "#,##0;[Red](#,##0);-";
      }
      if (rowNumber % 2 === 0) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.stripe } };
      }
    });
  });

  worksheet.headerFooter.oddFooter = "&LA Perfume Story&C&P / &N&RConfidential";
  return worksheet;
}

export async function downloadExcelWorkbook(workbook, fileName = "report") {
  try {
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: EXCEL_MIME });
    const safeFileName = String(fileName || "report").replace(/\.xlsx$/i, "");
    saveAs(blob, `${safeFileName}.xlsx`);
    return true;
  } catch (error) {
    console.error("Excel export failed:", error);
    toast.error("فشل تصدير ملف Excel");
    return false;
  }
}
