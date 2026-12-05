import { theme } from "../theme";
import { getBusinessDateKey } from "./businessDay";

function safeSheetName(name, index) {
  const cleaned = String(name || `Sheet${index + 1}`)
    .replace(/[\\/?*:[\]]/g, " ")
    .slice(0, 31)
    .trim();
  return cleaned || `Sheet${index + 1}`;
}

function activeLanguage(explicitLanguage) {
  if (explicitLanguage === "ar" || explicitLanguage === "en") return explicitLanguage;
  if (typeof document !== "undefined") {
    const language = document.documentElement?.lang || "";
    const direction = document.documentElement?.dir || "";
    if (/^ar(?:-|$)/i.test(language) || direction.toLowerCase() === "rtl") return "ar";
  }
  return "en";
}

export const exportToExcel = async (sheets, fileName = "report", options = {}) => {
  const lang = activeLanguage(options.lang);
  const { createExcelWorkbook, addJsonWorksheet, downloadExcelWorkbook } =
    await import("./excelExport");
  const workbook = createExcelWorkbook();
  const isSheetBundle = Array.isArray(sheets) && sheets.length > 0 && sheets.every(
    (entry) => entry && typeof entry === "object" && Object.prototype.hasOwnProperty.call(entry, "data")
  );
  const entries = isSheetBundle ? sheets : [{ sheet: "Report", data: Array.isArray(sheets) ? sheets : [] }];
  (entries.length ? entries : [{ sheet: "Report", data: [] }]).forEach((entry, index) => {
    addJsonWorksheet(workbook, safeSheetName(entry.sheet, index), entry.data, { lang });
  });
  return downloadExcelWorkbook(workbook, fileName);
};

export function exportReportBundleToExcel(sheets, fileName = "APS_Report", options = {}) {
  const normalized = (Array.isArray(sheets) ? sheets : []).map((entry) => ({
    sheet: entry.sheet,
    data: Array.isArray(entry.data) ? entry.data : [],
  }));
  return exportToExcel(normalized, fileName, options);
}

function hexToRgb(hex) {
  const value = String(hex || theme.colors.primary || "#173A5E").replace("#", "");
  const normalized = value.length === 3 ? value.split("").map((part) => part + part).join("") : value;
  return [0, 2, 4].map((index) => parseInt(normalized.slice(index, index + 2), 16));
}

const AR_HEADERS = {
  rank: "الترتيب", branch: "الفرع", branchName: "الفرع", employee: "الموظف",
  employeeName: "اسم الموظف", branches: "الفروع", grossSales: "إجمالي المبيعات",
  returns: "المرتجعات", returnAmount: "قيمة المرتجعات", netSales: "صافي المبيعات",
  currentNetSales: "صافي المبيعات الحالية", previousNetSales: "صافي مبيعات الفترة السابقة",
  expenses: "المصروفات", expenseAmount: "قيمة المصروفات", target: "المستهدف",
  targetAmount: "قيمة المستهدف", achievement: "نسبة تحقيق المستهدف", invoices: "عدد الفواتير",
  invoiceCount: "عدد الفواتير", averageInvoice: "متوسط الفاتورة",
  averageInvoiceGrowth: "نمو متوسط الفاتورة", salesGrowth: "نمو المبيعات",
  growth: "نسبة النمو", currentInvoices: "فواتير الفترة الحالية",
  previousInvoices: "فواتير الفترة السابقة", invoiceGrowth: "نمو عدد الفواتير",
  previousAverageInvoice: "متوسط الفاتورة بالفترة السابقة", hour: "الساعة", peakHour: "ساعة الذروة",
  peakSales: "مبيعات ساعة الذروة", quietHour: "أقل ساعة نشاطًا", quietSales: "مبيعات أقل ساعة نشاطًا",
  oil: "الزيت", product: "المنتج", productName: "اسم المنتج", category: "الفئة",
  quantity: "الكمية", quantityML: "الكمية (مللي)", unit: "الوحدة", container: "العبوة",
  sold: "المباع", returned: "المرتجع", netUsage: "صافي الاستخدام",
  outQuantity: "الكمية المنصرفة", returnedQuantity: "الكمية المرتجعة للمخزون",
  currentQuantity: "الكمية الحالية بالمخزون", usedQuantity: "الكمية المستخدمة",
  averageDailyUsage: "متوسط الاستخدام اليومي", averagePerDay: "متوسط الاستخدام اليومي",
  coverageDays: "تغطية المخزون (أيام)", date: "التاريخ", invoice: "رقم الفاتورة",
  total: "الإجمالي", totalCost: "إجمالي التكلفة", amount: "القيمة", status: "الحالة",
  action: "الإجراء", module: "القسم", by: "بواسطة", note: "ملاحظات", reason: "السبب",
  type: "النوع", cash: "نقدي", visa: "فيزا", instapay: "إنستاباي",
  sales: "المبيعات",
  userName: "اسم المستخدم",
};

function headerLabel(key, isArabic) {
  if (isArabic) return AR_HEADERS[key] || "بيانات";
  return String(key).replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase());
}

function isIdentifierField(key = "") {
  return /(^id$|id$|code$|phone|mobile|barcode|sku|serial|invoice(?:number|no|code)$|account(?:number|no|code)$|date|time|year|month|zip|postal)/i.test(String(key));
}

function formatPdfValue(value, key, isArabic) {
  if (value === null || value === undefined || value === "") return "—";
  if (value instanceof Date) {
    return new Intl.DateTimeFormat(isArabic ? "ar-EG" : "en-GB", {
      year: "numeric", month: "2-digit", day: "2-digit",
      ...(key === "createdAt" ? { hour: "2-digit", minute: "2-digit" } : {}),
    }).format(value);
  }
  if (typeof value?.toDate === "function") return formatPdfValue(value.toDate(), key, isArabic);
  if (typeof value === "object" && typeof value.seconds === "number") {
    return formatPdfValue(new Date(value.seconds * 1000), key, isArabic);
  }
  if (Array.isArray(value)) return value.map((item) => String(item ?? "")).join("، ");
  if (typeof value === "object") {
    try { return JSON.stringify(value); } catch { return "—"; }
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    if (isIdentifierField(key)) return String(value);
    return new Intl.NumberFormat(isArabic ? "ar-EG" : "en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Math.abs(value) < 0.5 ? 0 : value);
  }
  return String(value);
}

function isAuditLogSection(data) {
  const firstRow = Array.isArray(data) ? data.find((row) => row && typeof row === "object") : null;
  return Boolean(firstRow) && ["id", "date", "action", "module", "by", "branch", "status"].every(
    (key) => Object.prototype.hasOwnProperty.call(firstRow, key)
  );
}

function tableRows(data, isArabic) {
  if (!Array.isArray(data) || data.length === 0) {
    return {
      head: [[isArabic ? "البيانات" : "Data"]],
      body: [[isArabic ? "لا توجد بيانات" : "No data"]],
    };
  }
  const sourceColumns = [...new Set(data.flatMap((row) => Object.keys(row || {})))];
  const columns = isArabic ? [...sourceColumns].reverse() : sourceColumns;
  return {
    head: [columns.map((column) => headerLabel(column, isArabic))],
    body: data.map((row) => columns.map((column) => formatPdfValue(row?.[column], column, isArabic))),
  };
}

export async function exportReportBundleToPDF(bundle, fileName = "APS_Report") {
  const [jsPdfModule, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const JsPDF = jsPdfModule.jsPDF || jsPdfModule.default;
  const autoTable = autoTableModule.autoTable || autoTableModule.default;
  const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const brand = hexToRgb(theme.colors.primary);
  const muted = [94, 103, 115];
  const isArabic = Boolean(bundle?.isArabic);
  if (isArabic) {
    const { registerAmiriFont } = await import("./registerAmiriFont");
    await registerAmiriFont(doc);
  }
  const font = isArabic ? "Amiri-Regular" : "helvetica";
  let currentY = 14;

  // Keep jsPDF's bidi reordering disabled. Applying setR2L(true) after an
  // AutoTable draw leaks into subsequent mixed Arabic/Latin text and reverses
  // English headings, values, and page numbers.
  if (typeof doc.setR2L === "function") doc.setR2L(false);

  if (bundle?.logo) {
    try { doc.addImage(bundle.logo, "PNG", 14, 9, 24, 12); }
    catch (error) { console.warn("Report logo could not be added", error); }
  }

  doc.setFont(font, "normal");
  doc.setFontSize(17);
  doc.setTextColor(...brand);
  doc.text(String(bundle?.title || "A Perfume Story Report"), isArabic ? 280 : 14, currentY + 15, {
    align: isArabic ? "right" : "left",
  });
  currentY += 22;
  doc.setFontSize(10);
  doc.setTextColor(...muted);
  doc.text(String(bundle?.period || ""), isArabic ? 280 : 14, currentY, {
    align: isArabic ? "right" : "left",
  });
  currentY += 8;

  if (Array.isArray(bundle?.summary) && bundle.summary.length) {
    const summaryHead = isArabic ? ["القيمة", "المؤشر"] : ["Metric", "Value"];
    const summaryBody = isArabic
      ? bundle.summary.map((row) => [row?.[1] ?? "—", row?.[0] ?? "—"])
      : bundle.summary.map((row) => [row?.[0] ?? "—", row?.[1] ?? "—"]);
    autoTable(doc, {
      startY: currentY,
      head: [summaryHead],
      body: summaryBody,
      theme: "grid",
      styles: {
        font,
        fontSize: 9,
        cellPadding: 3,
        halign: isArabic ? "right" : "left",
        valign: "middle",
      },
      headStyles: { fillColor: brand, textColor: [255, 255, 255], fontStyle: "normal" },
      alternateRowStyles: { fillColor: [245, 248, 252] },
      margin: { left: 14, right: 14 },
    });
    currentY = doc.lastAutoTable.finalY + 7;
  }

  (bundle?.sections || []).forEach((section) => {
    if (currentY > 175) {
      doc.addPage();
      currentY = 16;
    }
    if (typeof doc.setR2L === "function") doc.setR2L(false);
    doc.setFont(font, "normal");
    doc.setFontSize(13);
    doc.setTextColor(...brand);
    doc.text(String(section.title || "Report section"), isArabic ? 280 : 14, currentY, {
      align: isArabic ? "right" : "left",
    });
    currentY += 3;
    const isAuditLogs = isArabic && isAuditLogSection(section.data);
    const { head, body } = tableRows(section.data, isArabic);
    autoTable(doc, {
      startY: currentY,
      head,
      body,
      theme: "grid",
      styles: {
        font,
        // Compact audit rows slightly so a single trailing event is less likely
        // to spill onto an almost-empty final page.
        fontSize: isAuditLogs ? 7 : 7.5,
        cellPadding: isAuditLogs
          ? { top: 1.15, right: 1.4, bottom: 1.15, left: 1.4 }
          : 2,
        overflow: "linebreak",
        halign: isArabic ? "right" : "left",
        valign: "middle",
      },
      headStyles: { fillColor: brand, textColor: [255, 255, 255], fontStyle: "normal", halign: isArabic ? "right" : "left" },
      alternateRowStyles: { fillColor: [245, 248, 252] },
      margin: { left: 14, right: 14, ...(isAuditLogs ? { bottom: 11 } : {}) },
      rowPageBreak: "avoid",
      showHead: "everyPage",
    });
    currentY = doc.lastAutoTable.finalY + 9;
  });

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    if (typeof doc.setR2L === "function") doc.setR2L(false);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text(`${page} / ${pageCount}`, 280, 202, { align: "right" });
  }
  doc.save(`${fileName}.pdf`);
}

export const exportToPDF = (data, title = "Report", options = {}) => {
  return exportReportBundleToPDF({
    title,
    period: getBusinessDateKey(),
    sections: [{ title, data }],
    logo: options.logo,
    isArabic: false,
  }, title);
};
