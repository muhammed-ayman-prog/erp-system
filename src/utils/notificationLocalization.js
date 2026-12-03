const MESSAGE_PAIRS = [
  // General validation and feedback
  ["اختر فرع محدد أولًا", "Select a specific branch first."],
  ["اختر فرعًا محددًا أولًا", "Select a specific branch first."],
  ["اختر فرعًا محددًا قبل المتابعة", "Select a specific branch before continuing."],
  ["اختر تاريخ العملية", "Select the transaction date."],
  ["اختر تاريخ عملية صحيحًا، ولا يمكن اختيار تاريخ مستقبلي", "Select a valid transaction date. Future dates are not allowed."],
  ["أدخل مبلغًا صحيحًا", "Enter a valid amount."],
  ["أدخل مبلغ التارجت اليومي", "Enter the daily branch bonus amount."],
  ["أدخل مبلغ البونص اليومي للفرع", "Enter the daily branch bonus amount."],
  ["اكتب التصنيف", "Enter the category."],
  ["اختر الموظف", "Select an employee."],
  ["اختر الموظف وأدخل المبلغ", "Select an employee and enter the amount."],
  ["راجع مبالغ الدفع", "Check the payment amounts."],
  ["أدخل مبلغ دفع واحد على الأقل", "Enter at least one payment amount."],
  ["المبلغ المدفوع أقل من إجمالي الفاتورة", "The amount paid is less than the invoice total."],
  ["المبلغ المدفوع أكبر من إجمالي الفاتورة", "The amount paid is greater than the invoice total."],
  ["اختار طريقة الدفع", "Select a payment method."],
  ["الكارت فاضي", "The cart is empty."],
  ["اختار فرع الأول", "Select a branch first."],
  ["ادخل رقم التليفون", "Enter the phone number."],
  ["ادخل اسم العميل", "Enter the customer name."],
  ["اختر الموظف", "Select an employee."],
  ["حصل خطأ", "An error occurred."],
  ["حصل خطأ أثناء التعديل", "An error occurred while updating."],
  ["حدث خطأ أثناء التعديل", "An error occurred while updating."],
  ["حدث خطأ أثناء تنفيذ العملية", "An error occurred while processing the operation."],
  ["فشل تصدير ملف Excel", "Excel export failed."],
  ["تم تصدير التقرير", "Report exported successfully."],
  ["لا توجد تغييرات", "There are no changes to save."],

  // Expenses, employee bonuses, branch shift bonus, and employee loans
  ["تم إضافة المصروف", "Expense added successfully."],
  ["تم تعديل المصروف", "Expense updated successfully."],
  ["تم إضافة الحافز", "Bonus added successfully."],
  ["تم تعديل الحافز", "Bonus updated successfully."],
  ["تم إضافة السلفة", "Loan added successfully."],
  ["تم تعديل السلفة", "Loan updated successfully."],
  ["تم تسجيل التارجت اليومي للفرع", "Branch daily bonus saved successfully."],
  ["تم تسجيل بونص الفرع اليومي", "Branch daily bonus saved successfully."],
  ["تم تعديل التارجت اليومي للفرع", "Branch daily bonus updated successfully."],
  ["تم تعديل بونص الفرع اليومي", "Branch daily bonus updated successfully."],
  ["حدث خطأ أثناء إضافة السلفة", "An error occurred while adding the loan."],
  ["حدث خطأ أثناء إضافة الحافز", "An error occurred while adding the bonus."],
  ["حدث خطأ أثناء تسجيل التارجت اليومي", "An error occurred while saving the branch daily bonus."],
  ["حدث خطأ أثناء تسجيل بونص الفرع اليومي", "An error occurred while saving the branch daily bonus."],
  ["حدث خطأ أثناء تعديل التارجت اليومي", "An error occurred while updating the branch daily bonus."],
  ["حدث خطأ أثناء تعديل بونص الفرع اليومي", "An error occurred while updating the branch daily bonus."],
  ["حصل خطأ أثناء تعديل الحافز", "An error occurred while updating the bonus."],

  // Sales and product selection
  ["المنتج خلص", "This product is out of stock."],
  ["الزيت غير متوفر في المخزون", "This oil is out of stock."],
  ["حدد كمية الزيت بالملليلتر", "Specify the oil quantity in milliliters."],
  ["ادخل كمية الزيت الثاني", "Enter the quantity for the second oil."],
  ["لا يمكن اختيار نفس الزيت مرتين", "The same oil cannot be selected twice."],
  ["الكمية المطلوبة أكبر من المتاح في المخزون", "The requested quantity exceeds the available stock."],
  ["وصلت لأقصى كمية", "The maximum available quantity has been reached."],
  ["الكمية وصلت للحد الأقصى", "The maximum available quantity has been reached."],

  // Invoices and returns
  ["الفاتورة ملغاة بالفعل", "This invoice has already been cancelled."],
  ["لا يمكن إلغاء فاتورة تم عليها Refund سابق", "An invoice with a previous refund cannot be cancelled."],
  ["الفاتورة غير موجودة", "Invoice not found."],
  ["العبوة دي مباعة من فاتورة تانية، ومينفعش ترجعها من الفاتورة دي", "This item was sold on another invoice and cannot be returned from this invoice."],
  ["لم يؤكد الخادم تسجيل المرتجع", "The server did not confirm that the return was saved."],
  ["رقم الفاتورة الأصلية غير متاح", "Original invoice reference is missing."],
  ["الفاتورة الأصلية غير موجودة", "Original invoice not found."],
  ["حدث خطأ أثناء تحميل الفاتورة", "Failed to load original invoice."],
  ["تعذر تحميل القروض", "Loan loading failed."],
  ["تعذر تحميل الحوافز", "Bonus loading failed."],
  ["تعذر تحميل التارجت اليومي للفرع", "Branch daily bonus loading failed."],
  ["تعذر تحميل بونص الفرع اليومي", "Branch daily bonus loading failed."],

  // Branches and users
  ["لازم تدخل كود الفرع", "Enter the branch code."],
  ["لازم تعمل تسجيل دخول الأول", "Please sign in first."],
  ["املأ كل البيانات", "Please complete all required fields."],
  ["اختار الفرع", "Select a branch."],
  ["اربط حساب السيلز بموظف من فريق كل فرع مخصص له قبل الحفظ", "Assign the sales account to an employee in every assigned branch before saving."],
  ["اعمل Login تاني", "Please sign in again."],
  ["تم إنشاء المستخدم بنجاح", "User created successfully."],
  ["تم التحديث بنجاح", "Updated."],
  ["تعذر تحميل البيانات", "Error loading data."],
  ["حدث خطأ", "Error."],
  ["تعذر تحميل بيانات المستخدمين", "Error loading data"],
  ["تم إنشاء المستخدم بنجاح", "User created successfully"],
  ["تم التحديث بنجاح", "Updated"],

  // Common server messages
  ["يرجى تسجيل الدخول أولًا.", "Login first"],
  ["الحساب غير نشط أو لا يملك صلاحية استخدام النظام.", "Active user account required"],
  ["ليست لديك صلاحية لتنفيذ هذه العملية", "You are not authorized to perform this action."],
  ["قاعدة البيانات ما زالت تجهز الفهرس المطلوب لهذا الاستعلام. انتظر اكتمال البناء ثم حدّث الصفحة", "The database is still building the index required by this query. Wait for it to finish, then refresh the page."],
  ["ليست لديك صلاحية لتنفيذ هذه العملية.", "You are not authorized to perform this action"],
  ["ليست لديك صلاحية للعمل على هذا الفرع.", "You are not authorized for this branch"],
  ["يجب اختيار فرع محدد.", "A specific branch is required"],
  ["يجب اختيار فرع محدد.", "A concrete branch is required"],
  ["الفرع غير موجود.", "Branch not found"],
  ["المستخدم غير موجود.", "User not found"],
  ["عملية الشراء غير موجودة.", "Purchase not found"],
  ["تم التراجع عن عملية الشراء بالفعل.", "Purchase already undone"],
  ["تغير سعر المنتج. حدّث بيانات المنتج ثم حاول مرة أخرى", "The cart price has changed. Refresh the product and try again."],
  ["لا يمكن بيع هذا المنتج كزيت خام", "This product cannot be sold as pure oil."],
  ["العبوة المحددة غير متاحة حاليًا", "Selected box/container is unavailable."],
  ["لا يوجد سعر بيع صالح للعبوة المحددة", "Selected box has no valid selling price."],
  ["الفرع مؤرشف ولا يمكنه استلام مشتريات", "Archived branches cannot receive purchases."],
  ["تم تغيير أصناف عملية الشراء. أعد تحميل الصفحة ثم حاول مرة أخرى", "Purchase items changed. Reload and try again."],
  ["الكمية المسجلة للهالك أكبر من الكمية المتاحة في المخزون", "Waste quantity exceeds available stock."],
  ["الفرع غير متاح حاليًا", "Branch is unavailable."],
  ["السلة فارغة.", "The cart is empty"],
  ["العبوة المحددة غير متاحة حاليًا.", "Selected box/container is unavailable"],
  ["لا يوجد سعر بيع صالح للعبوة المحددة.", "Selected box has no valid selling price"],
  ["لا يمكن بيع هذا المنتج كزيت خام.", "This product cannot be sold as pure oil"],
  ["بيانات تكلفة المنتج غير صحيحة.", "Product cost configuration is invalid"],
  ["يلزم تحديد فرع صالح للتحقق من حالة التقفيل اليومي.", "A valid branch is required to verify the daily closing"],
  ["تعذر تحديد تاريخ العملية.", "Cannot determine the transaction business date"],
  ["تاريخ العملية غير صحيح.", "Transaction has an invalid business date"],
  ["تعذر تحديد تاريخ الفاتورة الأصلي.", "Cannot determine the original invoice business date"],
  ["نوع تعديل تاريخ العملية غير مدعوم.", "Unsupported business-date mutation type"],
];

const ERROR_CODE_MESSAGES = {
  "permission-denied": {
    ar: "ليست لديك صلاحية لتنفيذ هذه العملية.",
    en: "You do not have permission to perform this action.",
  },
  unauthenticated: {
    ar: "انتهت جلسة تسجيل الدخول. سجّل الدخول مرة أخرى.",
    en: "Your session has expired. Please sign in again.",
  },
  "failed-precondition": {
    ar: "لا يمكن تنفيذ العملية في الحالة الحالية. راجع البيانات وحالة اليومية.",
    en: "This operation cannot be completed in the current state. Check the data and daily closing status.",
  },
  "invalid-argument": {
    ar: "بعض البيانات المدخلة غير صحيحة. راجع الحقول وحاول مرة أخرى.",
    en: "Some of the provided information is invalid. Check the fields and try again.",
  },
  "not-found": {
    ar: "السجل المطلوب غير موجود أو تم حذفه.",
    en: "The requested record could not be found or has been deleted.",
  },
  "already-exists": {
    ar: "هذا السجل موجود بالفعل.",
    en: "This record already exists.",
  },
  "resource-exhausted": {
    ar: "تم تجاوز حد الطلبات المسموح به. حاول مرة أخرى لاحقًا.",
    en: "The request limit was reached. Please try again later.",
  },
  unavailable: {
    ar: "الخدمة غير متاحة حاليًا. تحقق من الاتصال وحاول مرة أخرى.",
    en: "The service is temporarily unavailable. Check your connection and try again.",
  },
  "deadline-exceeded": {
    ar: "استغرق تنفيذ العملية وقتًا أطول من المتوقع. تحقق من النتيجة قبل إعادة المحاولة.",
    en: "The operation took longer than expected. Check its result before retrying.",
  },
  internal: {
    ar: "حدث خطأ داخلي أثناء تنفيذ العملية. حاول مرة أخرى، وإذا تكرر تواصل مع المسؤول.",
    en: "An internal error occurred. Try again, and contact an administrator if it persists.",
  },
  aborted: {
    ar: "تم إيقاف العملية بسبب تعارض في البيانات. حدّث الصفحة ثم حاول مرة أخرى.",
    en: "The operation was aborted because of a data conflict. Refresh the page and try again.",
  },
  "auth/invalid-credential": {
    ar: "بيانات تسجيل الدخول غير صحيحة.",
    en: "The sign-in details are incorrect.",
  },
  "auth/wrong-password": {
    ar: "كلمة المرور غير صحيحة.",
    en: "The password is incorrect.",
  },
  "auth/user-not-found": {
    ar: "لا يوجد حساب بهذه البيانات.",
    en: "No account was found with these details.",
  },
  "auth/user-disabled": {
    ar: "تم إيقاف هذا الحساب. تواصل مع المسؤول.",
    en: "This account has been disabled. Contact an administrator.",
  },
  "auth/too-many-requests": {
    ar: "تم إجراء محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",
    en: "Too many attempts. Wait a moment and try again.",
  },
  "auth/network-request-failed": {
    ar: "تعذر الاتصال بالخدمة. تحقق من اتصال الإنترنت.",
    en: "The service could not be reached. Check your internet connection.",
  },
  "auth/invalid-email": {
    ar: "البريد الإلكتروني غير صحيح.",
    en: "The email address is invalid.",
  },
  "auth/weak-password": {
    ar: "كلمة المرور ضعيفة. استخدم كلمة مرور أقوى.",
    en: "The password is too weak. Choose a stronger password.",
  },
};

const normalize = (value) => String(value ?? "")
  .normalize("NFKC")
  .replace(/[\u200B-\u200D\uFEFF]/g, "")
  .replace(/\s+/g, " ")
  .trim()
  .replace(/[.!؟]+$/g, "");

const MESSAGE_LOOKUP = new Map();
for (const [arabic, english] of MESSAGE_PAIRS) {
  MESSAGE_LOOKUP.set(normalize(arabic), { ar: arabic, en: english });
  MESSAGE_LOOKUP.set(normalize(english), { ar: arabic, en: english });
}

function getErrorCode(value, message) {
  const explicitCode = typeof value === "object" && value
    ? String(value.code || "").toLowerCase()
    : "";
  if (explicitCode) return explicitCode.replace(/^functions\//, "");

  const text = String(message || "");
  const directCode = text.trim().toLowerCase().replace(/^functions\//, "");
  if (ERROR_CODE_MESSAGES[directCode]) return directCode;
  const namespaced = text.match(/\b(auth|functions|firestore)\/([a-z-]+)\b/i);
  if (namespaced) {
    const namespace = namespaced[1].toLowerCase();
    const code = namespaced[2].toLowerCase();
    return namespace === "auth" ? `auth/${code}` : code;
  }

  const grpc = text.match(/\b(PERMISSION_DENIED|UNAUTHENTICATED|FAILED_PRECONDITION|INVALID_ARGUMENT|NOT_FOUND|ALREADY_EXISTS|RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|INTERNAL|ABORTED)\b/i);
  if (grpc) {
    return grpc[1].toLowerCase().replaceAll("_", "-");
  }

  return "";
}

function translateServerMessage(message, lang) {
  const text = normalize(message);
  const closedDay = text.match(/^Business day (\d{4}-\d{1,2}-\d{1,2}) is closed\. An owner must reopen it before changing its transactions$/i);
  if (closedDay) {
    return lang === "ar"
      ? `اليومية بتاريخ ${closedDay[1]} مقفولة. يجب على المالك إعادة فتحها قبل تعديل العمليات الخاصة بها.`
      : `Business day ${closedDay[1]} is closed. An owner must reopen it before changing its transactions.`;
  }

  const originalReference = text.match(/^Invoice:\s*(.+)$/i);
  if (originalReference) {
    return lang === "ar" ? `فاتورة: ${originalReference[1]}` : `Invoice: ${originalReference[1]}`;
  }

  const itemAction = text.match(/^(.+?)\s+(added|updated)\s*$/i);
  if (itemAction) {
    return lang === "ar"
      ? (itemAction[2].toLowerCase() === "added"
        ? `تمت إضافة ${itemAction[1]}`
        : `تم تحديث ${itemAction[1]}`)
      : `${itemAction[1]} ${itemAction[2].toLowerCase()}`;
  }

  const unavailableProduct = text.match(/^Product (.+) is unavailable$/i);
  if (unavailableProduct) {
    return lang === "ar"
      ? `المنتج ${unavailableProduct[1]} غير متاح حاليًا.`
      : `Product ${unavailableProduct[1]} is unavailable.`;
  }

  const productMissing = text.match(/^Product not found: (.+)$/i);
  if (productMissing) {
    return lang === "ar"
      ? `المنتج ${productMissing[1]} غير موجود.`
      : `Product ${productMissing[1]} was not found.`;
  }

  const validPriceMissing = text.match(/^A valid selling price is not configured(?: for (.+))?$/i);
  if (validPriceMissing) {
    return lang === "ar"
      ? `لم يتم إعداد سعر بيع صالح${validPriceMissing[1] ? ` للمنتج ${validPriceMissing[1]}` : ""}.`
      : `A valid selling price is not configured${validPriceMissing[1] ? ` for ${validPriceMissing[1]}` : ""}.`;
  }

  if (/missing or insufficient permissions|permission denied/i.test(text)) {
    return ERROR_CODE_MESSAGES["permission-denied"][lang];
  }

  if (/query requires an index|index is currently building/i.test(text)) {
    return lang === "ar"
      ? "قاعدة البيانات ما زالت تجهز الفهرس المطلوب لهذا الاستعلام. انتظر اكتمال البناء ثم حدّث الصفحة."
      : "The database is still building the index required by this query. Wait for it to finish, then refresh the page.";
  }

  if (/^Firebase(?:Error)?:/i.test(text) && lang === "ar") {
    return "تعذر تحميل البيانات أو تنفيذ العملية. حدّث الصفحة، وإذا استمر الخطأ تواصل مع المسؤول.";
  }

  return null;
}

export function localizeNotificationMessage(value, language = "ar") {
  const lang = language === "en" ? "en" : "ar";
  if (typeof value !== "string") return value;

  const raw = value;
  const normalized = normalize(raw);
  if (!normalized) return raw;

  const mapped = MESSAGE_LOOKUP.get(normalized);
  if (mapped) return mapped[lang];

  const serverMessage = translateServerMessage(raw, lang);
  if (serverMessage) return serverMessage;

  // Translate well-known Firebase/Auth/Callable error codes into a helpful
  // user-facing message instead of showing the SDK's English exception text.
  const code = getErrorCode(value, raw);
  if (code && ERROR_CODE_MESSAGES[code]) {
    return ERROR_CODE_MESSAGES[code][lang];
  }

  if (lang === "ar" && /^(Loan|Bonus|Branch daily bonus|Branch daily targets) loading failed$/i.test(normalized)) {
    return "تعذر تحميل البيانات. تحقق من الاتصال والصلاحيات ثم حاول مرة أخرى.";
  }

  // Browser toasts and dialogs are user-facing. Avoid leaking an untranslated
  // raw English exception into the Arabic interface when no exact message exists.
  const hasArabic = /[\u0600-\u06FF]/.test(normalized);
  const hasLatin = /[A-Za-z]{2,}/.test(normalized);
  if (lang === "ar" && hasLatin && !hasArabic) {
    return "تعذر تنفيذ العملية. يرجى المحاولة مرة أخرى.";
  }
  if (lang === "en" && hasArabic && !hasLatin) {
    return "The operation could not be completed. Please try again.";
  }

  return raw;
}

export function localizeNotificationError(error, language = "ar") {
  const lang = language === "en" ? "en" : "ar";
  const message = typeof error === "string"
    ? error
    : (error?.message || error?.details || "");

  const normalizedMessage = normalize(message);
  const knownMessage = MESSAGE_LOOKUP.get(normalizedMessage);
  if (knownMessage) return knownMessage[lang];
  const translatedServerMessage = translateServerMessage(message, lang);
  if (translatedServerMessage) return translatedServerMessage;

  const code = getErrorCode(error, message);
  if (code && ERROR_CODE_MESSAGES[code]) {
    // A business-day lock carries a date that should remain visible to the user.
    const closedDay = String(message).match(/Business day (\d{4}-\d{1,2}-\d{1,2}) is closed/i);
    if (closedDay) {
      return lang === "ar"
        ? `اليومية بتاريخ ${closedDay[1]} مقفولة. يجب على المالك إعادة فتحها قبل تعديل العمليات الخاصة بها.`
        : `Business day ${closedDay[1]} is closed. An owner must reopen it before changing its transactions.`;
    }
    return ERROR_CODE_MESSAGES[code][lang];
  }

  return localizeNotificationMessage(message || "An unexpected error occurred.", lang);
}
