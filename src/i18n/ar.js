// Split locale dictionary. Keep keys and values in sync with the source dictionary.
export const translations = {
  ar: {
    purchaseHistory: {
      undo: "تراجع عن الشراء",
      undoConfirm: "هل تريد التراجع عن عملية الشراء؟",
      undoSuccess: "تم التراجع عن عملية الشراء بنجاح",
      undoFailed: "فشل التراجع عن عملية الشراء",
      undone: "تم التراجع",
      undoneMessage: "تم التراجع عن هذه العملية",
      totalItems: "عدد الأصناف",
      totalQuantity: "إجمالي الكمية",
      noHistory: "لا توجد عمليات شراء حتى الآن",
    },

    sidebar: {
      main: "الرئيسية",
      operations: "العمليات",
      management: "الإدارة",
      home: "الرئيسية",
      dashboard: "لوحة التحكم",
      sales: "المبيعات",
      expenses: "المصروفات",
      returns: "المرتجعات",

      inventory: "المخزون",
      purchases: "المشتريات",
      waste: "الهدر",
      pricing: "التسعير",
      targets: "التارجت والأداء",

      reports: "التقارير",

      customers: "العملاء",
      branches: "الفروع",
      users: "المستخدمين",

      logs: "السجلات",

      operationsPage: "العمليات",
      finance: "المالية",

      dailyClosing: "التقفيل اليومي",
      dailyClosingHistory: "سجل التقفيل",
    },

    topbar: {
      appName: "A Perfume Story",
      erp: "إدارة الفروع والمبيعات",
      allBranches: "كل الفروع",
      allAssignedBranches: "كل الفروع المخصصة",
      selectBranchForOperation: "اختر فرعًا محددًا للمتابعة",
      english: "الإنجليزية",
      arabic: "العربية",
      settings: "الإعدادات",
      logout: "تسجيل الخروج",
    },

    branchNames: {
      abbasAkkad1: "عباس العقاد 1",
      abbasAkkad2: "عباس العقاد 2",
      abbasAkkad3: "عباس العقاد 3",
      cityStars: "سيتي ستارز",
      cityStars2: "سيتي ستارز 2",
      elObour: "العبور",
      elRehab: "الرحاب",
    },

    dashboard: {
      title: "الرئيسية",

      alerts: "التنبيهات",

      noSales: "لا توجد مبيعات في الفترة المحددة",
      noAuthorizedBranch: "لا يوجد فرع مصرح به متاح لحسابك.",

      sales: "المبيعات",
      orders: "مرة",
      invoices: "الفواتير",

      today: "اليوم",
      todaySales: "مبيعات اليوم",

      profit: "الأرباح",
      avgMargin: "متوسط الهامش",
      avgOrder: "متوسط الطلب",
      growth: "النمو",

      branchPerformance: "أداء الفروع",
      profitableBranches: "أكثر الفروع ربحًا",
      noBranchData: "لا توجد بيانات فروع",

      fastMoving: "الأكثر مبيعًا",
      deadStock: "الراكد",
      neverSold: "لم يتم بيعه",

      recentActivity: "آخر النشاطات",
      noActivity: "لا توجد نشاطات حديثة",

      criticalStock: "المخزون الحرج",
      criticalOils: "الزيوت الحرجة",
      criticalContainers: "العبوات الحرجة",
      criticalOriginals: "الأوريجنال الحرجة",
      criticalProducts: "منتجات الجسم الحرجة",

      bestBranch: "أفضل فرع",
      ofTotalSales: "من إجمالي المبيعات",
      branches: "فروع",

      threshold: "الحد الأدنى",
      outOfStock: "نفد",
      critical: "حرج",
      low: "منخفض",

      mostProfitableProducts: "أعلى المنتجات ربحًا",
      topSellingProducts: "أكثر المنتجات مبيعًا",
      unitsSold: "قطعة مباعة",
      mostConsumedOils: "الأكثر استهلاكًا",
      mostProfitableOils: "أعلى الزيوت ربحًا",

      branchStock: "مخزون الفروع",

      executive: {
        title: "النظرة التنفيذية",
        headline: "أعمالك في صورة واحدة",
        subtitle: "متابعة مركزة للمبيعات وأداء الفروع والأهداف والحالة التشغيلية.",
        refresh: "تحديث البيانات",
        refreshing: "جارٍ تحديث البيانات…",
        refreshed: "آخر تحديث",
        period: "الفترة المحددة",
        today: "اليوم",
        last7Days: "آخر 7 أيام",
        thisMonth: "هذا الشهر",
        lastMonth: "الشهر الماضي",
        from: "من",
        to: "إلى",
        allBranches: "كل الفروع المصرح بها",
        allAssignedBranches: "كل الفروع المخصصة",
        selectedBranch: "الفرع المحدد",
        netSales: "صافي المبيعات",
        netSalesNote: "المبيعات بعد الخصم مطروحًا منها المرتجعات المنفذة خلال الفترة.",
        salesAfterDiscounts: "المبيعات بعد الخصم",
        completedInvoices: "إجمالي الفواتير المكتملة قبل خصم المرتجعات.",
        returns: "المرتجعات والمبالغ المستردة",
        refundsByDate: "تُنسب إلى تاريخ تنفيذ المرتجع.",
        invoices: "عدد الفواتير",
        invoicesShort: "فاتورة",
        averageInvoice: "متوسط الفاتورة",
        averageInvoiceNote: "صافي المبيعات مقسومًا على عدد الفواتير المكتملة.",
        expenses: "المصروفات",
        expensesNote: "تُعرض بصورة مستقلة ولا تمثل صافي الربح.",
        operationsOverview: "ملخص المصروفات والهالك والحركة المالية للموظفين",
        operationsOverviewDescription: "إجماليات الفترة وتفاصيلها داخل نطاق الفروع المصرح به.",
        wasteOverview: "كميات الهالك",
        wasteOverviewDescription: "الهالك المسجل حسب الصنف والفرع والسبب، مع فصل وحدات الزيوت عن القطع.",
        wasteOperations: "عمليات الهالك",
        wasteOperationsShort: "عملية",
        wasteOilQuantity: "هالك الزيوت",
        wastePieceQuantity: "هالك باقي الأصناف",
        wasteTopOils: "أكثر الزيوت تعرضًا للهالك",
        wasteTopItems: "أكثر الأصناف هالكًا",
        wasteByBranch: "الهالك حسب الفرع",
        wasteByReason: "الهالك حسب السبب",
        otherWasteReason: "أخرى / غير محدد",
        noWaste: "لا توجد عمليات هالك مسجلة خلال هذه الفترة.",
        noWasteProducts: "لا توجد أصناف مسجلة.",
        noWasteBranches: "لا توجد فروع لديها هالك مسجل.",
        noWasteReasons: "لا توجد أسباب هالك مسجلة.",
        wasteEntriesShort: "سجل",
        wasteQuantityNote: "الكميات فقط: الزيوت بالملليلتر وباقي الأصناف بالقطعة، دون احتساب أي تكلفة.",
        wasteDataUnavailable: "تعذر تحميل بيانات الهالك أو المنتجات.",
        openWaste: "فتح صفحة الهالك",
        expenseBreakdown: "ملخص المصروفات",
        expenseBreakdownDescription: "تحليل المصروفات المسجلة حسب التصنيف والفرع.",
        openExpenses: "فتح المصروفات",
        expenseTransactions: "عملية مصروف",
        expenseToSalesRatio: "المصروفات إلى صافي المبيعات",
        expenseToSalesNote: "قيمة المصروفات مقسومة على صافي المبيعات.",
        expensePeriodChange: "التغير عن الفترة السابقة",
        transactionsShort: "عملية",
        topExpenseCategories: "أعلى تصنيفات المصروفات",
        expensesByBranch: "المصروفات حسب الفرع",
        noExpenseCategories: "لا توجد مصروفات مسجلة خلال هذه الفترة.",
        expensesDataUnavailable: "تعذر تحميل سجلات المصروفات.",
        loansOverview: "سلف الموظفين",
        loansOverviewDescription: "السلف المسجلة خلال الفترة المحددة.",
        loanTransactions: "سلفة",
        employeesShort: "موظف",
        topLoanEmployees: "أعلى السلف المسجلة حسب الموظف",
        loansByBranch: "السلف المسجلة حسب الفرع",
        noLoans: "لا توجد سلف مسجلة خلال هذه الفترة.",
        loanDataNote: "يعرض السلف المسجلة خلال الفترة فقط. سجلات النظام الحالية لا تحتوي على السداد أو مواعيد الاستحقاق أو الرصيد المتبقي.",
        loansDataUnavailable: "تعذر تحميل سجلات السلف.",
        bonusesOverview: "حوافز الموظفين",
        bonusesOverviewDescription: "قيمة الحوافز المسجلة خلال الفترة المحددة.",
        bonusTransactions: "حافز",
        topBonusEmployees: "أعلى الحوافز المسجلة حسب الموظف",
        bonusesByBranch: "الحوافز المسجلة حسب الفرع",
        noBonuses: "لا توجد حوافز مسجلة خلال هذه الفترة.",
        bonusDataNote: "يعرض الحوافز المسجلة فقط. السجلات الحالية لا تحتوي على حالة الاعتماد أو الصرف.",
        bonusesDataUnavailable: "تعذر تحميل سجلات الحوافز.",
        alertWasteIncrease: "ارتفاع كميات الهالك",
        alertWasteIncreaseDetail: "زادت كمية نوع واحد أو أكثر من الهالك بنسبة 25٪ على الأقل مقارنة بالفترة السابقة.",
        alertExpenseIncrease: "ارتفاع المصروفات بنسبة 25٪ أو أكثر",
        previousPeriod: "مقارنة بالفترة السابقة",
        newCompared: "بيانات جديدة في هذه الفترة",
        salesTrend: "اتجاه المبيعات",
        salesTrendDescription: "متابعة الفواتير المكتملة والمرتجعات خلال الفترة المحددة.",
        netSalesLabel: "صافي المبيعات",
        salesAfterDiscountsLabel: "المبيعات بعد الخصم",
        returnsLabel: "المرتجعات",
        noSalesInRange: "لا توجد مبيعات أو مرتجعات خلال هذه الفترة.",
        incompleteSalesData: "تعذر تحميل بيانات المبيعات أو المرتجعات. تم إخفاء هذه المؤشرات لتجنب عرض إجماليات مضللة.",
        incompleteTargetData: "بيانات المستهدف أو المبيعات غير مكتملة. تم إخفاء نسبة التحقيق حتى تحميل جميع المصادر المطلوبة.",
        incompleteInventoryData: "تعذر تحميل بيانات المخزون أو المنتجات. تنبيهات المخزون غير متاحة.",
        targetProgress: "تحقيق المستهدف",
        targetProgressDescription: "أهداف الفروع محسوبة نسبيًا على أيام الفترة المحددة.",
        targetReached: "تم تحقيق المستهدف",
        inProgress: "قيد التحقيق",
        achieved: "المحقق",
        target: "مستهدف الفترة",
        remaining: "المتبقي",
        noTargetsConfigured: "لا توجد أهداف فروع محددة لهذه الفترة.",
        manageTargets: "إدارة الأهداف",
        branchPerformance: "أداء الفروع",
        branchPerformanceDescription: "الترتيب حسب نسبة تحقيق المستهدف ثم صافي المبيعات.",
        noBranchRows: "لا توجد بيانات أداء للفروع خلال هذه الفترة.",
        targetAchievement: "المستهدف",
        noTarget: "لا يوجد مستهدف",
        teamPerformance: "أداء فريق العمل",
        teamPerformanceDescription: "نتائج البائعين داخل نطاق فروعك، مرتبة حسب تحقيق المستهدف عند ضبطه.",
        myPerformance: "أدائي الشخصي",
        myPerformanceDescription: "مبيعاتك ونسبة تحقيق مستهدفك عبر سجلات الموظف المرتبطة بحسابك.",
        noPersonalTarget: "لم يتم تحديد مستهدف مبيعات شخصي لهذه الفترة.",
        myTargetDetails: "فتح تفاصيل مستهدفي",
        noEmployees: "لا توجد بيانات أداء للبائعين خلال هذه الفترة.",
        achievedShort: "تحقيق",
        topProducts: "المنتجات الأكثر مبيعًا",
        topProductsDescription: "الترتيب حسب عدد الوحدات المباعة، وليس الإيراد أو الربح.",
        units: "وحدة",
        noProducts: "لا توجد مبيعات منتجات مسجلة خلال هذه الفترة.",
        oilUsage: "أعلى استهلاك للزيوت",
        inventoryHealth: "حالة المخزون",
        inventoryHealthDescription: "أرصدة المخزون الحالية في نطاق الفروع المصرح بها.",
        outOfStock: "نفد المخزون",
        lowStock: "مخزون منخفض / حرج",
        noCriticalStock: "لا توجد تنبيهات نقص مخزون في البيانات المحملة.",
        openInventory: "فتح المخزون",
        recentActivity: "أحدث النشاطات",
        recentActivityDescription: "أحدث المبيعات والمرتجعات والحركات التشغيلية خلال الفترة.",
        activitySale: "تسجيل عملية بيع",
        activityReturn: "تسجيل مرتجع",
        activityExpense: "تسجيل مصروف",
        activityPurchase: "تسجيل مشتريات",
        activityLoan: "تسجيل سلفة",
        activityBonus: "تسجيل حافز",
        noActivity: "لا توجد نشاطات متاحة خلال هذه الفترة.",
        dataWarning: "تعذر تحميل بعض بيانات لوحة التحكم.",
        dataWarningDetail: "أحد مصادر البيانات أو أكثر أعاد خطأ. قد تكون بعض المؤشرات غير مكتملة؛ حدّث البيانات أو راجع صلاحيات الوصول.",
        periodSummary: "ملخص الفترة",
        openReports: "فتح التقارير التفصيلية",
        alertCenter: "مركز التنبيهات التشغيلية",
        alertCenterDescription: "عناصر قد تحتاج إلى تدخل إداري في الوقت الحالي.",
        noOperationalAlerts: "لا توجد تنبيهات تشغيلية في البيانات المتاحة.",
        alertOutOfStock: "منتجات نفد مخزونها",
        alertOutOfStockDetail: "راجع المنتجات التي وصل رصيدها إلى صفر في المخزون.",
        alertLowStock: "منتجات منخفضة المخزون",
        alertLowStockDetail: "راجع المنتجات التي وصل رصيدها إلى الحد الأدنى المحفوظ للمنتج أو أقل.",
        alertSalesDrop: "انخفاض المبيعات بنسبة 20% أو أكثر",
        alertClosingMissing: "تقفيل اليوم لم يُسجل بعد",
        alertClosingDifference: "تقفيلات يومية تحتاج مراجعة",
        alertClosingDifferenceDetail: "يوجد تقفيل به فرق في الدفع أو بيانات مطابقة غير مكتملة.",
        alertPendingApprovals: "طلبات تحويل تحتاج مراجعتك",
        alertPendingApprovalsDetail: "افتح العمليات لمراجعة الطلبات التي يمكنك اتخاذ قرار بشأنها.",
        paymentMix: "توزيع المبيعات حسب طريقة الدفع",
        paymentMixDescription: "المبيعات المحصلة نقدًا أو فيزا أو إنستاباي، بما فيها الفواتير ذات الدفع المقسّم.",
        totalCollected: "إجمالي تحصيل الفواتير",
        paymentCash: "نقدي",
        paymentVisa: "فيزا",
        paymentInstapay: "إنستاباي",
        refundsByMethod: "المرتجعات",
        noPaymentData: "لا توجد مبالغ مسجلة بطرق الدفع المعروفة خلال الفترة.",
        discountReturns: "الخصومات والمرتجعات",
        discountReturnsDescription: "متابعة الخصومات الممنوحة والمبالغ المستردة خلال الفترة.",
        totalDiscounts: "إجمالي الخصومات",
        ofPreDiscountSales: "من قيمة المبيعات قبل الخصم",
        returnRate: "نسبة المرتجعات",
        discountCaution: "تُقرأ الخصومات من حقل الخصم المحفوظ بالفاتورة. السجلات القديمة التي لا تحتوي على هذا الحقل قد تجعل إجمالي الخصومات أقل من الحقيقي.",
        monthEndForecast: "توقع المبيعات بنهاية الشهر",
        monthEndForecastNote: "تقدير خطي مبني على متوسط صافي المبيعات اليومي خلال الشهر الحالي، وليس نتيجة مضمونة.",
        projectedValue: "القيمة المتوقعة",
        branchComparison: "مقارنة أداء الفروع",
        branchComparisonDescription: "مقارنة المبيعات ومتوسط الفاتورة والمرتجعات والخصومات والمصروفات بين الفروع المتاحة.",
        branchName: "الفرع",
        hourlySales: "المبيعات حسب الساعة",
        hourlySalesDescription: "حركة المبيعات وعدد الفواتير حسب توقيت القاهرة المحلي.",
        peakHour: "ساعة الذروة",
        quietHour: "أقل ساعة نشطة",
        noHourlyData: "لا توجد فواتير مسجلة بتوقيت يمكن تحليله خلال الفترة.",
        reorderSuggestions: "اقتراحات إعادة التوريد",
        reorderSuggestionsDescription: "المنتجات التي يغطي مخزونها 14 يومًا أو أقل، وفق متوسط الاستهلاك المسجل خلال آخر 30 يومًا.",
        coverage: "التغطية",
        days: "يوم",
        noReorderSuggestions: "لا توجد حاليًا منتجات سريعة الحركة تحتاج اقتراح زيادة رصيدها لتغطية 14 يومًا.",
        reorderDisclaimer: "الكميات المقترحة تستهدف تغطية استهلاك 14 يومًا. هي مؤشرات استرشادية فقط ولا تنشئ أوامر شراء.",
        dailyClosingOverview: "حالة التقفيل اليومي",
        dailyClosingOverviewDescription: "حالة التقفيل ومطابقة وسائل الدفع لكل فرع اليوم.",
        viewClosingHistory: "سجل التقفيلات",
        closingDataUnavailable: "تعذر تحميل بيانات التقفيل اليومي لهذا الحساب.",
        closingBalanced: "مطابق",
        closingDifference: "يوجد فرق",
        closingReview: "يحتاج مراجعة",
        closingNotRecorded: "لم يُسجل بعد",
        closingNoActivity: "لا توجد مبيعات أو مرتجعات اليوم",
        pendingApprovals: "موافقات تحويل معلقة",
        pendingApprovalsDescription: "طلبات التحويل التي يملك هذا الحساب صلاحية مراجعتها.",
        openOperations: "فتح العمليات",
        actionableRequests: "طلبات في انتظار قرارك",
        noPendingApprovals: "لا توجد طلبات تحويل في انتظار مراجعتك.",
        approvalsUnavailable: "تعذر تحميل حالة طلبات التحويل.",
        averageInvoiceShort: "متوسط الفاتورة",
        refundsShort: "مرتجعات",
        accountingNote: "ملاحظة محاسبية: صافي المبيعات = إجمالي الفواتير المكتملة بعد الخصم ناقص المرتجعات المنسوبة إلى تاريخ تنفيذها. تُعرض المصروفات بصورة مستقلة ولا يتم تقديمها على أنها صافي الربح.",
      },
    },

    activity: {
      sale: "بيع",
      return: "مرتجع",
      partialReturn: "مرتجع جزئي",
      invoiceCancelled: "إلغاء فاتورة",
    },

    common: {
      details:"التفاصيل",
      clearFilters: "مسح الفلاتر",
      clearAll: "مسح الكل",
      clear: "مسح",
      history:"تاريخ المنتج",
      search: "بحث...",

      from: "من",
      to: "إلى",

      fromDate: "من تاريخ",
      toDate: "إلى تاريخ",

      date: "التاريخ",

      all: "الكل",

      add: "إضافة",
      edit: "تعديل",
      delete: "حذف",
      save: "حفظ",
      cancel: "إلغاء",
      close: "إغلاق",

      confirm: "تأكيد",
      confirmAction: "هل أنت متأكد؟",

      processing: "جاري التنفيذ...",
      loading: "جاري التحميل...",
      creating: "جاري الإنشاء...",

      success: "تم",
      warning: "تحذير",
      error: "حدث خطأ",

      retry: "إعادة المحاولة",
      refresh: "تحديث",
      done: "تم",

      show: "إظهار",
      hide: "إخفاء",

      active: "نشط",
      inactive: "غير نشط",
      disabled: "معطل",
      disable: "تعطيل",
      activate: "تفعيل",

      available: "متاح",
      notAvailable: "غير متوفر",

      quantity: "الكمية",
      qty: "الكمية",

      amount: "المبلغ",
      price: "السعر",

      note: "الملاحظة",

      name: "الاسم",
      email: "البريد الإلكتروني",
      password: "كلمة المرور",

      branch: "الفرع",
      user: "المستخدم",

      status: "الحالة",
      actions: "الإجراءات",

      records: "سجل",

      noData: "لا توجد بيانات",
      notFound: "غير موجود",

      page: "صفحة",
      prev: "السابق",
      next: "التالي",

      archive: "أرشفة",
      restore: "استعادة",

      yes: "نعم",
      no: "لا",

      excel: "إكسل",
      pdf: "PDF",

      currency: "ج.م",

      cash: "كاش",
      visa: "فيزا",
      instapay: "انستاباي",

      lowStock: "مخزون منخفض",
      outOfStock: "نفد",

      max: "الحد الأقصى",
      ml: "مل",
      pcs: "قطعة",

      unknown: "غير معروف",

      days: "أيام",

      updated: "تم التعديل بنجاح",

      back: "رجوع",
      exportExcel: "تصدير إكسل",},

    subCategories: {
      french: "فرنسي",
      oriental: "شرقي",
      body: "منتجات الجسم",
      original: "أوريجنال",
      containers: "العبوات",
    },
    logs: {
      title: "سجل المراجعة",

      metadata: "بيانات إضافية",
      close: "إغلاق",

      totalLogs: "إجمالي السجلات",
      todayLogs: "اليوم",
      failedLogs: "فاشلة",
      criticalLogs: "حرجة",

      search: "بحث داخل السجل...",

      allModules: "كل الوحدات",
      allActions: "كل الإجراءات",
      allStatus: "كل الحالات",
      allSeverity: "كل المستويات",

      action: "العملية",
      module: "القسم",
      user: "المستخدم",
      target: "العنصر",
      status: "الحالة",
      severity: "الأهمية",
      time: "الوقت",

      success: "نجاح",
      error: "خطأ",
      pending: "قيد التنفيذ",

      info: "معلومة",
      warning: "تحذير",
      danger: "حرج",

      details: "التفاصيل",
      summary: "الملخص",

      before: "قبل",
      after: "بعد",

      changes: "التغييرات",

      noLogs: "لا توجد سجلات",

      auditDetails: "تفاصيل العملية",
      auditRecords: "سجل العمليات",

      branch: "الفرع",
      createdAt: "وقت التنفيذ",
      performedBy: "تم بواسطة",

      total: "الإجمالي",
      cost: "التكلفة",
      profit: "الربح",

      invoiceNumber: "رقم الفاتورة",
      customerName: "اسم العميل",
      customerPhone: "رقم العميل",
      seller: "البائع",

      paymentMethod: "طريقة الدفع",
      paymentCategory: "فئة الدفع",

      overallMargin: "هامش الربح",

      totalItems: "عدد الأصناف",
      totalQty: "إجمالي الكمية",
      totalProfit: "إجمالي الربح",
      totalCost: "إجمالي التكلفة",

      activity: "سجل العمليات",
      products: "سجل المنتجات",

      reversed: "تم التراجع",

      create: "إضافة",
      archive: "أرشفة",
      restore: "استرجاع",
      edit: "تعديل",

      productCreated: "تم إنشاء المنتج",
      productArchived: "تمت أرشفة المنتج",
      productRestored: "تم استرجاع المنتج",
      productEdited: "تم تعديل المنتج",

      transferId: "رقم التحويل",
      adjustmentId: "رقم التعديل",

      fromBranch: "من فرع",
      fromBranchName: "من فرع",

      toBranch: "إلى فرع",
      toBranchName: "إلى فرع",

      activityId: "رقم العملية",
      activityType: "نوع العملية",

      reason: "السبب",
      adjustType: "نوع التعديل",

      transfer: "تحويل مخزون",
      adjust: "تعديل مخزون",

      logActions: {
        CREATE_USER: "إنشاء مستخدم",
        UPDATE_USER: "تعديل مستخدم",
        DELETE_USER: "حذف مستخدم",
        TOGGLE_USER_STATUS: "تغيير حالة المستخدم",
        CREATE_MONTHLY_TARGET: "إنشاء هدف شهري",
        UPDATE_MONTHLY_TARGET: "تحديث هدف شهري",
        REOPEN_DAILY_CLOSING: "إعادة فتح التقفيل اليومي",
        LOGIN_SUCCESS: "تسجيل دخول",
        LOGIN_FAILED: "فشل تسجيل الدخول",
        LOGOUT: "تسجيل خروج",

        CREATE_INVOICE: "إنشاء فاتورة",
        UPDATE_INVOICE: "تعديل فاتورة",
        CANCEL_INVOICE: "إلغاء فاتورة",

        FULL_REFUND: "استرجاع كامل",
        PARTIAL_REFUND: "استرجاع جزئي",
        RETURN_RESALE: "مرتجع وإعادة بيع",

        CREATE_PRODUCT: "إنشاء منتج",
        UPDATE_PRODUCT: "تعديل منتج",
        DELETE_PRODUCT: "حذف منتج",
        ARCHIVE_PRODUCT: "أرشفة منتج",
        RESTORE_PRODUCT: "استعادة منتج",

        CREATE_PURCHASE: "إضافة مشتريات",
        UPDATE_PURCHASE: "تعديل مشتريات",
        DELETE_PURCHASE: "حذف مشتريات",
        UNDO_PURCHASE: "التراجع عن المشتريات",

        TRANSFER_STOCK: "تحويل مخزون",
        CREATE_TRANSFER_REQUEST: "إنشاء طلب تحويل",
        APPROVE_TRANSFER_REQUEST: "الموافقة على طلب تحويل",
        REJECT_TRANSFER_REQUEST: "رفض طلب تحويل",
        UNDO_TRANSFER: "التراجع عن التحويل",

        ADJUST_STOCK: "تعديل مخزون",
        UNDO_ADJUSTMENT: "التراجع عن التعديل",

        EDIT_ACTIVITY: "تعديل عملية",

        CREATE_WASTE: "تسجيل هالك",
        UPDATE_WASTE: "تعديل هالك",
        DELETE_WASTE: "حذف هالك",

        CREATE_EXPENSE: "إضافة مصروف",
        ADD_EXPENSE: "إضافة مصروف",
        UPDATE_EXPENSE: "تعديل مصروف",
        DELETE_EXPENSE: "حذف مصروف",

        CREATE_LOAN: "إضافة سلفة",
        ADD_LOAN: "إضافة سلفة",
        UPDATE_LOAN: "تعديل سلفة",
        DELETE_LOAN: "حذف سلفة",

        CREATE_BONUS: "إضافة حافز",
        ADD_BONUS: "إضافة حافز",
        UPDATE_BONUS: "تعديل حافز",
        DELETE_BONUS: "حذف حافز",
        ADD_BRANCH_DAILY_TARGET: "إضافة تارجت يومي للفرع",
        UPDATE_BRANCH_DAILY_TARGET: "تعديل تارجت يومي للفرع",

        CREATE_BRANCH: "إنشاء فرع",
        UPDATE_BRANCH: "تعديل فرع",
        ENABLE_BRANCH: "تفعيل فرع",
        DISABLE_BRANCH: "تعطيل فرع",
        ARCHIVE_BRANCH: "أرشفة فرع",
        RESTORE_BRANCH: "استعادة فرع",

        CREATE_CUSTOMER: "إضافة عميل",
        UPDATE_CUSTOMER: "تعديل عميل",
        DELETE_CUSTOMER: "حذف عميل",
        ADD_CUSTOMER_NOTE: "إضافة ملاحظة عميل",

        PRICE_UPDATE: "تحديث سعر",
        UPDATE_PRICE: "تعديل سعر",

        DAILY_CLOSING: "التقفيل اليومي",
        CREATE_DAILY_CLOSING: "إنشاء تقفيل يومي",
        UPDATE_DAILY_CLOSING: "تعديل تقفيل يومي",
        DELETE_DAILY_CLOSING: "حذف تقفيل يومي",

        EXPORT_REPORT: "تصدير تقرير",

        CHANGE_PASSWORD: "تغيير كلمة المرور",
        UPDATE_PROFILE: "تعديل الملف الشخصي",
        UPDATE_SETTINGS: "تعديل الإعدادات",

        RESET_SYSTEM: "إعادة ضبط النظام",
      },

      modules: {
        Users: "المستخدمين",
        Sales: "المبيعات",
        Inventory: "المخزون",
        Customers: "العملاء",
        Branches: "الفروع",
        Pricing: "التسعير",
        Expenses: "المصروفات",
        Reports: "التقارير",
        Waste: "الهالك",
        Operations: "العمليات",
        Finance: "المالية",
      },
    },

    system: {
      name: "A Perfume Story",
      subtitle: "نظام الإدارة",
    },

    sales: {
      totalSales: "إجمالي المبيعات",
    },

    returns: {
      title: "المرتجعات",
      subtitle: "متابعة جميع عمليات الاسترجاع والاستبدال",

      total: "إجمالي المرتجعات",

      totalRefunds: "إجمالي المرتجعات",
      cashRefunds: "مرتجع كاش",
      visaRefunds: "مرتجع فيزا",
      instapayRefunds: "مرتجع انستاباي",

      invoice: "الفاتورة",
      product: "المنتج",
      type: "النوع",

      items: "العناصر المرتجعة",

      returned: "مرتجع",
      sold: "تم بيعها",

      refund: "استرجاع",
      exchange: "استبدال",

      container: "العبوة",

      search: "ابحث برقم الفاتورة أو المنتج أو الفرع...",

      noReturns: "لا توجد مرتجعات",

      selectReturn: "اختر عملية مرتجع لعرض التفاصيل",
      selectReturnDescription:
        "اختر أي مرتجع من الجدول لعرض تفاصيله.",
    },

    navigation: {
      main: "الرئيسية",
      management: "الإدارة",
      operations: "العمليات",

      dashboard: "لوحة التحكم",
      sales: "المبيعات",
      expenses: "المصروفات",
      returns: "المرتجعات",

      inventory: "المخزون",
      purchases: "المشتريات",
      waste: "الهدر",
      pricing: "الأسعار",

      reports: "التقارير",

      customers: "العملاء",
      branches: "الفروع",
      users: "المستخدمين",

      logs: "السجلات",

      settings: "الإعدادات",
    },
    operations: {
      title: "العمليات",
      productCreated:"تم انشاء المنتج",
      productArchived:"تم ارشفة المنتج",
      productRestored:"تم استعادة المنتج",
      transfer: "تحويل",
      adjust: "تعديل المخزون",

      fromBranch: "من فرع",
      toBranch: "إلى فرع",

      selectProduct: "اختار منتج",

      product: "المنتج",
      products: "المنتجات",

      addProduct: "إضافة منتج",
      productsManagement: "إدارة المنتجات",

      available: "المتاح",
      quantity: "الكمية",

      reason: "السبب (اختياري)",
      type: "النوع",

      increase: "زيادة",
      decrease: "نقص",

      activityLog: "سجل العمليات",

      noResults: "لا توجد نتائج",
      noChanges: "لا توجد أي تعديلات",

      exceedStock: "الكمية أكبر من المتاح",
      notEnoughStock: "المخزون مش كفاية ❌",
      sameBranch: "مينفعش تحول لنفس الفرع ❌",

      loadingTransfer: "جارى التحويل...",
      loadingAdjust: "جارى التعديل...",

      transferSuccess: "تم التحويل بنجاح 🔥",
      submitTransferRequest: "إرسال طلب تحويل",
      submittingTransferRequest: "جارٍ إرسال الطلب...",
      transferRequestSuccess: "تم إرسال طلب التحويل. لم يتغير المخزون.",
      transferRequests: "طلبات التحويل",
      myTransferRequests: "طلبات التحويل الخاصة بي",
      stockNotChangedUntilApproval: "المخزون لن يتغير إلا بعد موافقة صاحب الصلاحية.",
      transferApprovalHelp: "راجع الطلبات المعلقة. سيتم إعادة فحص المخزون قبل الموافقة.",
      transferDate: "تاريخ التحويل الفعلي",
      transferDateHint: "اختر التاريخ الذي انتقلت فيه البضاعة فعليًا. لا يُسمح بتاريخ مستقبلي.",
      backdatedTransfer: "تحويل بتاريخ سابق",
      backdatedTransferNotice: "هذا الطلب بتاريخ أقدم من تاريخ تسجيله، وسيظهر للمراجع بعلامة واضحة.",
      backdatedTransferOwnerNotice: "سيتم تسجيل التحويل بتاريخ سابق مع تمييزه بوضوح في سجل التحويلات.",
      requestCreatedAt: "تاريخ تسجيل الطلب",
      transferRegisteredAt: "تاريخ تسجيل الحركة",
      searchTransferHistory: "ابحث بالمنتج أو الفرع أو المستخدم أو رقم التحويل...",
      activityTypeLabel: "نوع العملية",
      allActivityTypes: "كل أنواع العمليات",
      transfersOnly: "التحويلات فقط",
      adjustmentsOnly: "تعديلات المخزون فقط",
      dateFrom: "من تاريخ",
      dateTo: "إلى تاريخ",
      backdatedOnly: "التحويلات بتاريخ سابق فقط",
      clearTransferFilters: "مسح الفلاتر",
      invalidTransferDate: "أدخل تاريخ تحويل صحيحًا.",
      futureTransferDate: "لا يمكن اختيار تاريخ تحويل مستقبلي.",
      noTransferRequests: "لا توجد طلبات تحويل",
      pending: "معلق",
      approved: "تمت الموافقة",
      rejected: "مرفوض",
      requestedBy: "مقدم الطلب",
      approvedBy: "وافق عليه",
      rejectedBy: "رفضه",
      approveRequest: "موافقة",
      rejectRequest: "رفض",
      transferRequestApproved: "تمت الموافقة على طلب التحويل وتحديث المخزون.",
      transferRequestRejected: "تم رفض طلب التحويل. لم يتغير المخزون.",
      transferRequestAlreadyProcessed: "تمت معالجة طلب التحويل ده بالفعل.",
      transferOwnDecisionDenied: "مينفعش توافق أو ترفض طلب التحويل بتاعك.",
      transferOwnerApprovalOnly: "موافقة أو رفض طلب المشرف من اختصاص المالك فقط.",
      transferBranchAccessDenied: "مش مسموح لك تحول مخزون من الفرع ده.",
      transferSourceUnavailable: "فرع المصدر غير متاح للتحويل.",
      transferDestinationUnavailable: "فرع الوجهة غير متاح للتحويل.",
      transferProductUnavailable: "المنتج المختار غير متاح للتحويل.",

      undo: "تراجع",
      undoSuccess: "تم التراجع بنجاح",

      alreadyReversed: "تم التراجع عن هذه العملية بالفعل",

      invalidInventoryState: "حالة المخزون غير صالحة",

      fillRequiredFields: "يرجى ملء جميع الحقول المطلوبة",

      productAlreadyExists: "المنتج موجود بالفعل",

      confirmArchive: "هل تريد أرشفة هذا المنتج؟",

      invalidReverseTransfer: "لا يمكن التراجع عن هذا التحويل",

      invalidReverseOperation: "لا يمكن التراجع عن هذه العملية",

      invalidQuantity: "الكمية غير صالحة",

      reverse: "تراجع",
    },

    cart: {
      title: "الكارت",

      price: "السعر",

      empty: "الكارت فاضي",

      subtotal: "الإجمالي قبل الخصم",
      discount: "الخصم",
      total: "الإجمالي",

      add: "إضافة",
      added: "اتضاف 🔥",

      checkout: "الدفع",
      clear: "مسح الكارت",

      seller: "بائع",
      selectSeller: "اختر البائع",
      noSellers: "لا يوجد بائعين",
    },

    employees: {
      employee: "الموظف",
      selectEmployee: "اختر الموظف",

      noEmployees: "لا يوجد موظفون",},

    expenses: {
      title: "إدارة المصروفات",
      subtitle: "إدارة المصروفات والسلف والحوافز",

      tabs: {
        expenses: "المصروفات",
        expensesSubtitle: "إدارة مصروفات الفرع",

        loans: "السلف",
        loansSubtitle: "إدارة سلف الموظفين",

        bonus: "الحوافز",
        bonusSubtitle: "إدارة حوافز الموظفين والتارجت اليومي للفرع",
      },

      filters: {
        allCategories: "كل التصنيفات",
        allEmployees: "كل الموظفين",
      },

      add: "إضافة مصروف",
      addExpense: "إضافة مصروف",
      addLoan: "إضافة سلفة",
      addBonus: "إضافة حافز",
      branchDailyTarget: "تارجت يومي للفرع",
      branchDailyTargetDescription: "تسجيل مبلغ التارجت على الفرع دون ربطه بموظف معين.",
      addBranchDailyTarget: "إضافة تارجت يومي",
      editBranchDailyTarget: "تعديل التارجت اليومي",
      noBranchDailyTargets: "لا توجد أهداف يومية مسجلة لهذا الفرع في الفترة المحددة.",
      operationDate: "تاريخ العملية",

      editExpense: "تعديل مصروف",
      editLoan: "تعديل سلفة",
      editBonus: "تعديل حافز",

      amount: "المبلغ",
      note: "ملاحظة",

      category: "التصنيف",
      newCategory: "تصنيف جديد",

      totalEmployees: "عدد الموظفين",

      totalExpenses: "إجمالي المصروفات",
      totalLoans: "إجمالي السلف",
      totalBonuses: "إجمالي الحوافز",
      totalTransactions: "عدد العمليات",

      averageExpense: "متوسط المصروف",
      averageLoan: "متوسط السلفة",
      largestLoan: "أكبر سلفة",

      topCategory: "أعلى تصنيف",

      noExpenses: "لا توجد مصروفات",
      noLoans: "لا توجد سلف",
      noBonuses: "لا توجد حوافز",

      enterAmount: "اكتب المبلغ",

      selectEmployee: "اختر الموظف",},

   waste: {
  title: "الهدر",
  subtitle: "تسجيل ومتابعة المخزون المهدر",

  add: "تسجيل هدر",
  addItem: "إضافة منتج",
  addItems: "ضيف منتجات الأول",

  success: "تم تسجيل الهدر",

  productNotFound: "المنتج غير موجود",
  qtyExceeded: "الكمية أكبر من المخزون",

  selectBranch: "اختار فرع الأول",
  product: "منتج",
  type: "نوع الهدر",
  selectType: "اختر نوع الهدر",
  topWasteType: "أكثر نوع هدر",
  operations: "عملية",

  types: {
    tester: "تستر",
    atasheh: "اتاشة",
    damage: "هدر / كسر",
    other: "أخرى",
  },

  notes: "ملاحظات",
  otherNotesPlaceholder: "اكتب سبب الهدر أو الملاحظات",
  otherNotesRequired: "اكتب سبب الهدر أو الملاحظات",
  availableStock:"الكمية المتاحة",
  totalWastedQuantity: "إجمالي الكمية المهدرة",

  totalOperations: "إجمالي العمليات",
  totalQuantity: "إجمالي الكمية",
  todayWaste: "هدر اليوم",

  history: "سجل الهدر",

  noWaste: "لا توجد عمليات هدر",
  noWasteDescription:
    "ستظهر عمليات الهدر هنا بعد تسجيلها",

  removeItem: "حذف المنتج",
},

    customer: {
      customer: "العميل",

      title: "اسم العميل",
      tier: "تصنيف العميل",

      info: "بيانات العميل",

      name: "اسم العميل",
      phone: "رقم التليفون",

      noName: "بدون اسم",

      type: "النوع",

      avgOrder: "متوسط الطلب",

      inactive: "عميل غير نشط",

      totalSpent: "إجمالي الإنفاق",
      grossRevenue: "إجمالي المبيعات",
      refunded: "المرتجعات",
      netSpending: "الصافي",

      orders: "عدد الطلبات",
      purchases: "المشتريات",

      lastVisit: "آخر زيارة",
      latestVisit: "أحدث زيارة",

      noPurchases: "لا توجد مشتريات",

      whatsapp: "واتساب",

      notesTags: "الملاحظات والتصنيفات",
      addTag: "إضافة تصنيف",
      saveNotes: "حفظ الملاحظات",
      addCustomerNotes: "أضف ملاحظات عن العميل...",

      searchCustomers: "ابحث بالاسم أو الرقم...",

      mostSpending: "الأعلى إنفاقًا",
      mostOrders: "الأكثر طلبًا",

      new: "جديد",
      loyal: "دائم",
      vip: "مميز",
      elite: "النخبة",
    },
    categories: {
      containers:"عبوات",
      original:"اوريجنال",
      body: "منتجات الجسم",
      oriental:"شرقي",
      french:"فرنسي"
    },

    products: {
      title: "المنتجات",

      categoriesLabel: "الأقسام",

      search: "ابحث عن منتج...",

      noProducts: "لا توجد منتجات",

      select: "اختار منتج",

      french: "فرنسي",
      oriental: "شرقي",
      body: "منتجات الجسم",
      original: "أورجينال",
      musk: "مسك",

      container: "عبوة",

      oil: "كمية الزيت",
      cream: "كريم",
      makhmaria: "مخمرية",

      ready: "جاهز",
      standard: "عادي",

      chooseType: "اختار النوع",
      chooseGrade: "اختار الفئة",
      chooseContainer: "اختار العبوة",

      availableOptions: "الأحجام المتاحة",

      bottle: "زجاجة",
      box: "علبة",
      samples: "تولات",
      sample: "عينة",

      pureOil: "زيت خام",

      available: "متوفر",

      size: "الحجم",

      inStock: "متوفر",
      lowStock: "كمية قليلة",
      outOfStock: "إنتهى",
      low: "قليل",

      oilQty: "كمية الزيت (مل)",
      enterOilQty: "ادخل  كمية الزيت",

      noPrice: "لايوجد سعر لهذا المنتج",

      name: "الاسم",

      addProduct: "إضافة منتج",
      editProduct: "تعديل المنتج",
      createProduct: "إنشاء المنتج",

      productName: "اسم المنتج",
      productType: "نوع المنتج",

      category: "التصنيف",
      selectCategory: "اختر التصنيف",
      selectSubCategory: "اختر التصنيف الفرعي",
      selectType: "اختر النوع",

      oilCategory: "تصنيف الزيت",
      selectOilCategory: "اختر فئة الزيت",

      pricingTier: "فئة التسعير",
      selectPricingTier: "اختر شريحة التسعير",

      containerType: "نوع العبوة",

      costPrice: "سعر التكلفة",
      sellingPrice: "سعر البيع",

      minStock: "حد التنبيه الأدنى",

      archivedProducts: "المنتجات المؤرشفة",
      noArchivedProducts: "لا توجد منتجات مؤرشفة",

      types: {
        oil: "زيت",
        container: "عبوة",
        product: "منتجات الجسم",
        original: "اوريجنال",
        packaging: "تغليف",
      },

      subCategories: {
        bottle: "زجاجة",
        box: "بوكس",
        sample: "عينة",
        cream:"كريم",
        makhmaria:"مخمرية",
      },
      categories:{
        makhmaria:"مخمرية",


        original: "أوريجينال",},

      categoriesMap: {
        cream: "كريم",
        makhmaria: "مخمرية",
        original: "اوريجنال",
      },

      oilCategories: {
        french: "فرنسي",
        oriental: "شرقي",
        musk: "مسك",
      },

      pricing: {
        french: "فرنسي",
        orientalA: "شرقي A",
        orientalB: "شرقي B",
        orientalC: "شرقي C",
        tahara: "طهارة",
        rumman: "رمان",
        crystal: "كريستال",
        muskTahara: "مسك طهارة",
        muskRumman: "مسك رمان",
        muskCrystal: "مسك كريستال",
        halfTola: "نصف تولة",
        tola: "تولة",
      },
    },

    payment: {
      method: "طريقة الدفع",
      cash: "كاش",
      visa: "فيزا",
      instapay: "انستاباي",
    },

    customers: {
      customer: "العميل",
    },

  "invoice": {
    "salesType": "نوع البيع",
    "cash": "نقدي",
    "credit": "آجل",
    "total": "الإجمالي",
    "invoice": "الفاتورة",
    "details": "تفاصيل الفاتورة",
    "price": "السعر",
    "quantity": "الكمية",
    "item": "الصنف"
  },
    invoices: {
      title: "الفواتير",
      subtitle: "إدارة ومتابعة جميع الفواتير",

      view: "عرض الفواتير",

      number: "رقم الفاتورة",
      invoice: "الفاتورة",

      total: "الإجمالي",
      date: "التاريخ",

      saleType: "نوع البيع",
      saleDate: "تاريخ البيع",
      createdAt: "تاريخ الإدخال",

      type: "نوع الفاتورة",

      sale: "بيع جديد",
      returnResale: "إعادة بيع مرتجع",
      mixed: "مختلطة",

      refunded: "مرتجع بالكامل",
      partialRefunded: "مرتجع جزئي",
      completed: "مكتملة",
      cancelled: "ملغي",

      refund: "استرجاع",
      exchange: "استبدال",

      refundItems: "استرجاع منتجات",
      refundInfo: "بيانات المرتجع",

      confirmRefund: "تأكيد الاسترجاع",

      returnedItems: "المنتجات المرتجعة",

      refundSuccess: "تم الاسترجاع بنجاح",
      cancelSuccess: "تم إلغاء الفاتورة بنجاح",

      maxRefundExceeded: "الكمية أكبر من المتاح",

      closed: "الفاتورة متقفلة",

      select: "اختر فاتورة",
      selectQty: "اختر كمية",

      print: "طباعة الفاتورة",

      search: "ابحث بالاسم أو الرقم...",

      salesName: "اسم البائع",
      enteredBy: "تم بواسطة",

      cancelReason: "سبب الإلغاء",

      activityHistory: "سجل العمليات",

      filter: {
        sales: "فلترة بالبائع",
      },

      cancelWarning: "هل تريد إلغاء هذه الفاتورة؟",
      cancelReasons: {
        select: "اختر سبب الإلغاء...",
        customerRequest: "طلب العميل",
        invoiceEntryError: "خطأ في إدخال الفاتورة",
        productError: "خطأ في المنتج",
        priceError: "خطأ في السعر",
        paymentMethodError: "خطأ في طريقة الدفع",
        duplicateInvoice: "فاتورة مكررة",
        other: "أخرى...",
        customPlaceholder: "اكتب سبب الإلغاء...",
      },
    },

    inventory: {
      title: "المخزون",

      stock: "الكمية",

      addStock: "إضافة مخزون",

      productsAvailable: "منتج متاح",

      lowStock: "كمية قليلة",
      outOfStock: "غير متوفر",

      oil: "زيت",
      container: "عبوة",
      product: "منتج",
      original: "أوريجنال",
    },

    reports: {
      title: "التقارير",

      sales: "تقرير المبيعات",
      expenses: "تقرير المصروفات",

      profits: "الأرباح",
      netRevenue: "صافي الإيراد",

      invoices: "الفواتير",

      dateFrom: "من",
      dateTo: "إلى",

      exportByBranch: "تصدير حسب الفرع",

      best: "أفضل فرع",
      worst: "أضعف فرع",

      salesOverTime: "المبيعات مع الوقت",

      topCustomers: "أفضل العملاء",
      topProducts: "أكثر المنتجات",

      oilUsage: "استهلاك الزيوت",

      insights: "تحليل العميل",

      spendingTrend: "اتجاه الإنفاق",
    },

    users: {
      title: "المستخدمين",
      subtitle: "إدارة المستخدمين والصلاحيات",

      addUser: "إضافة مستخدم",

      search: "بحث عن مستخدم",

      user: "المستخدم",

      sales: "البائع",

      role: "الوظيفة",

      branch: "الفروع",

      permissions: "الصلاحيات",

      admin: "مدير",
      employee: "موظف",

      single: "مستخدم",},

    roles: {
      owner: "مالك النظام",

      manager: "مدير فرع",
      branchManager: "مدير فرع",
      assistantManager: "مساعد مدير",

      supervisor: "مشرف",

      seller: "بائع",
      sales: "موظف مبيعات",
    },

    branches: {
      title: "الفرع",

      branch: "الفرع",
      single: "الفرع",
      all: "كل الفروع",

      subtitle: "إدارة فروع الشركة",

      abbasAkkad1: "عباس العقاد 1",
      abbasAkkad2: "عباس العقاد 2",
      abbasAkkad3: "عباس العقاد 3",
      cityStars: "سيتي ستارز",
      elObour: "العبور",
      elRehab: "الرحاب",

      activeBranches: "فرع نشط",

      search: "ابحث عن فرع...",

      select: "اختار فرع الأول",

      add: "إضافة فرع",
      addBranch: "إضافة فرع",

      editBranch: "تعديل الفرع",

      manageBranches: "إدارة بيانات الفروع والموظفين",

      empty: "لا توجد فروع",

      users: "المستخدمين",

      employees: "الموظفين",
      employeeName: "اسم الموظف",
      addEmployee: "إضافة موظف",
      removeEmployee: "حذف الموظف",

      salesToday: "مبيعات اليوم",

      archiveConfirm: "هل تريد أرشفة {{name}} ؟",

      validation: {
        nameRequired: "اكتب اسم الفرع",
      },

      fields: {
        name: "اسم الفرع",
        code: "الكود",
        phone: "رقم الهاتف",
        manager: "المدير",
        address: "العنوان",
      },
    },

    settings: {
      title: "الإعدادات",

      language: "اللغة",

      systemName: "نظام الإدارة",
    },

    stockEntry: {
      title: "إضافة للمخزون",
      subtitle: "إضافة منتجات إلى المخزن",

      cart: "سلة المشتريات",
      emptyCart: "السلة فارغة",

      addButton: "إضافة للمخزن",
      addItem: "إضافة صنف",

      addProductsToCart:
        "ابدأ بإضافة منتجات لإنشاء عملية شراء.",

      searchProduct: "ابحث عن منتج...",

      quantity: "الكمية",

      items: "عدد الأصناف",
      totalQty: "إجمالي الكمية",
      totalQuantity: "إجمالي الكمية",

      history: "سجل المشتريات",

      savePurchase: "حفظ المشتريات",

      purchaseSaved: "تم حفظ المشتريات بنجاح",
      purchaseSaveFailed: "فشل في حفظ المشتريات",

      duplicateWarning:
        "في منتجات متكررة، متأكد؟",

      invalidQty:
        "الكمية لازم تكون أكبر من 0",

      selectBranch: "اختار فرع",
      selectBranchFirst:
        "يرجى اختيار الفرع أولاً",

      addItemsFirst: "ضيف منتجات الأول",

      noData: "لا توجد عمليات",
    },

    greetings: {
      morning: "صباح الخير",
      afternoon: "مساء الخير",
      evening: "مساء الخير",
      welcome: "أهلاً بعودتك",
    },

    dailyClosing: {
      title: "التقفيل اليومي",
      subtitle: "ملخص مالي يومي",

      summary: "ملخص اليومية",

      totalSales: "إجمالي المبيعات",
      salesTotal: "إجمالي المبيعات",

      invoices: "الفواتير",

      refunds: "المرتجعات",
      refundsTable: "المرتجعات",
      refundsOnly: "مرتجعات",

      expenses: "المصروفات",
      expensesTable: "المصروفات",
      expensesOnly: "مصروفات",

      loans: "السلف",
      loansOnly: "سلف",

      bonuses: "الحوافز",
      bonusesOnly: "حوافز",
      branchDailyTargets: "التارجت اليومي للفرع",

      expectedCash: "النقدية المتوقعة",
      actualCash: "الكاش الفعلي",

      reconciliation: "تسوية الكاش",

      cashSales: "المبيعات النقدية",

      cashMatched: "الكاش مطابق",
      matched: "الكاش مطابق",
      matchedCount: "مطابق",

      difference: "الفرق",

      cashOver: "زيادة في الكاش",
      cashShortage: "عجز في الكاش",

      expected: "المتوقع",
      actual: "الفعلي",

      invoice: "الفاتورة",
      invoiceCount: "الفواتير",

      product: "المنتج",

      category: "التصنيف",

      amount: "المبلغ",
      qty: "الكمية",

      note: "ملاحظات",
      notes: "ملاحظات",
      notesTitle: "ملاحظات",

      writeNotes: "اكتب أي ملاحظات...",

      time: "الوقت",

      branch: "الفرع",
      user: "المستخدم",

      status: "الحالة",

      createdAt: "وقت الحفظ",

      latest: "الأحدث",

      highestCash: "أعلى كاش",
      highestDiff: "أعلى فرق",

      closings: "اليوميات",
      historyTitle: "سجل التقفيل اليومي",

      reviewClosings: "مراجعة جميع يوميات الفروع",

      saveClosing: "حفظ اليومية",
      saving: "جاري الحفظ...",

      closeDailyCash: "إغلاق اليومية",

      enterActualCash: "أدخل النقدية الفعلية الموجودة",

      alreadyClosed: "تم الإغلاق",
      completed: "تم إغلاق اليومية لهذا اليوم",
      dailyAlreadyClosed: "تم إغلاق اليومية بالفعل",

      dailyClosingSaved: "تم حفظ اليومية",

      somethingWentWrong: "حدث خطأ",

      search: "بحث...",

      noData: "لا توجد بيانات اليوم",

      cash: "كاش",
      visa: "فيزا",
      instapay: "انستاباي",

      cashOnly: "نقداً",
      shortages: "العجز",},

    purchaseMovement: {
      timeline: "السجل الزمني لحركات المخزون",
      noMovements: "لا توجد حركات مشتريات",
      timelineError: "تعذر تحميل حركات المشتريات",
      historyError: "تعذر تحميل سجل المشتريات",
      movementDetailsUnavailable: "تفاصيل حركة المخزون التاريخية غير متاحة لهذه العملية.",
      undoDetailsUnavailable: "حركة التراجع التاريخية عن هذا الشراء غير مرتبطة في سجلات المخزون.",
      stockMovements: "حركات المخزون",
      movementType: "نوع الحركة",
      purchaseMovement: "شراء",
      undoMovement: "تراجع عن الشراء",
      reference: "مرجع الشراء",
      beforeQuantity: "الكمية قبل الحركة",
      afterQuantity: "الكمية بعد الحركة",
      unavailable: "غير متاح",
      loadMore: "تحميل المزيد",
    },
      dir: "rtl",},
};
