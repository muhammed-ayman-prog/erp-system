export const translations = {
  en: {
    purchaseHistory: {
      undo: "Undo Purchase",
      undoConfirm: "Are you sure you want to undo this purchase?",
      undoSuccess: "Purchase undone successfully",
      undoFailed: "Failed to undo purchase",
      undone: "Undone",
      undoneMessage: "This operation has been undone",
      totalItems: "Total Items",
      totalQuantity: "Total Quantity",
      noHistory: "No purchase history yet",
    },

    sidebar: {
      main: "Main",
      operations: "Operations",
      management: "Management",
      home: "Home",
      dashboard: "Dashboard",
      sales: "Sales",
      expenses: "Expenses",
      returns: "Returns",

      inventory: "Inventory",
      purchases: "Purchases",
      waste: "Waste",
      pricing: "Pricing",
      targets: "Targets & Performance",

      reports: "Reports",

      customers: "Customers",
      branches: "Branches",
      users: "Users",

      logs: "Logs",

      operationsPage: "Operations",
      finance: "Finance",

      dailyClosing: "Daily Closing",
      dailyClosingHistory: "Closing History",
    },

    logs: {
      title: "Audit Trail",

      metadata: "Metadata",
      close: "Close",

      totalLogs: "Total Logs",
      todayLogs: "Today",
      failedLogs: "Failed",
      criticalLogs: "Critical",

      search: "Search logs...",

      allModules: "All Modules",
      allActions: "All Actions",
      allStatus: "All Status",
      allSeverity: "All Severity",

      action: "Action",
      module: "Module",
      user: "User",
      target: "Target",
      status: "Status",
      severity: "Severity",
      time: "Time",

      success: "Success",
      error: "Error",
      pending: "Pending",

      info: "Info",
      warning: "Warning",
      danger: "Danger",

      details: "Details",
      summary: "Summary",

      before: "Before",
      after: "After",

      changes: "Changed Fields",

      noLogs: "No Logs Found",

      auditDetails: "Audit Details",
      auditRecords: "Audit Records",

      branch: "Branch",
      createdAt: "Created At",
      performedBy: "Performed By",

      total: "Total",
      cost: "Cost",
      profit: "Profit",

      invoiceNumber: "Invoice Number",
      customerName: "Customer Name",
      customerPhone: "Customer Phone",
      seller: "Seller",

      paymentMethod: "Payment Method",
      paymentCategory: "Payment Category",

      overallMargin: "Overall Margin",

      totalItems: "Total Items",
      totalQty: "Total Quantity",
      totalProfit: "Total Profit",
      totalCost: "Total Cost",

      activity: "Activity Logs",
      products: "Product Logs",

      reversed: "REVERSED",

      create: "Create",
      archive: "Archive",
      restore: "Restore",
      edit: "Edit",

      productCreated: "Product Created",
      productArchived: "Product Archived",
      productRestored: "Product Restored",
      productEdited: "Product Edited",

      transferId: "Transfer ID",
      adjustmentId: "Adjustment ID",

      fromBranch: "Source Branch",
      fromBranchName: "Source Branch Name",

      toBranch: "Destination Branch",
      toBranchName: "Destination Branch Name",

      activityId: "Activity ID",
      activityType: "Activity Type",

      reason: "Reason",
      adjustType: "Adjustment Type",

      transfer: "Stock Transfer",
      adjust: "Inventory Adjustment",
      logActions: {
        CREATE_USER: "Create User",
        UPDATE_USER: "Update User",
        DELETE_USER: "Delete User",
        TOGGLE_USER_STATUS: "Toggle User Status",
        CREATE_MONTHLY_TARGET: "Create Monthly Target",
        UPDATE_MONTHLY_TARGET: "Update Monthly Target",
        REOPEN_DAILY_CLOSING: "Reopen Daily Closing",
        LOGIN_SUCCESS: "Login Success",
        LOGIN_FAILED: "Login Failed",
        LOGOUT: "Logout",

        CREATE_INVOICE: "Create Invoice",
        UPDATE_INVOICE: "Update Invoice",
        CANCEL_INVOICE: "Cancel Invoice",
        EXCHANGE_INVOICE: "Exchange Invoice",

        FULL_REFUND: "Full Refund",
        PARTIAL_REFUND: "Partial Refund",
        RETURN_RESALE: "Return & Resale",

        CREATE_PRODUCT: "Create Product",
        UPDATE_PRODUCT: "Update Product",
        DELETE_PRODUCT: "Delete Product",
        ARCHIVE_PRODUCT: "Archive Product",
        RESTORE_PRODUCT: "Restore Product",

        CREATE_PURCHASE: "Create Purchase",
        UPDATE_PURCHASE: "Update Purchase",
        DELETE_PURCHASE: "Delete Purchase",
        UNDO_PURCHASE: "Undo Purchase",

        TRANSFER_STOCK: "Transfer Stock",
        CREATE_TRANSFER_REQUEST: "Create Transfer Request",
        APPROVE_TRANSFER_REQUEST: "Approve Transfer Request",
        REJECT_TRANSFER_REQUEST: "Reject Transfer Request",
        UNDO_TRANSFER: "Undo Transfer",

        ADJUST_STOCK: "Adjust Stock",
        UNDO_ADJUSTMENT: "Undo Adjustment",

        EDIT_ACTIVITY: "Edit Activity",

        CREATE_WASTE: "Create Waste",
        UPDATE_WASTE: "Update Waste",
        DELETE_WASTE: "Delete Waste",

        CREATE_EXPENSE: "Create Expense",
        ADD_EXPENSE: "Add Expense",
        UPDATE_EXPENSE: "Update Expense",
        DELETE_EXPENSE: "Cancel Expense",
        CANCEL_EXPENSE: "Cancel Expense",

        CREATE_LOAN: "Create Loan",
        ADD_LOAN: "Add Loan",
        UPDATE_LOAN: "Update Loan",
        DELETE_LOAN: "Cancel Loan",
        CANCEL_LOAN: "Cancel Loan",

        CREATE_BONUS: "Create Bonus",
        ADD_BONUS: "Add Bonus",
        UPDATE_BONUS: "Update Bonus",
        DELETE_BONUS: "Cancel Incentive",
        CANCEL_BONUS: "Cancel Incentive",
        DELETE_BRANCH_DAILY_TARGET: "Cancel Daily Branch Incentive",
        CANCEL_BRANCH_DAILY_BONUS: "Cancel Daily Branch Incentive",

        CREATE_BRANCH: "Create Branch",
        UPDATE_BRANCH: "Update Branch",
        ENABLE_BRANCH: "Enable Branch",
        DISABLE_BRANCH: "Disable Branch",
        ARCHIVE_BRANCH: "Archive Branch",
        RESTORE_BRANCH: "Restore Branch",

        CREATE_CUSTOMER: "Create Customer",
        UPDATE_CUSTOMER: "Update Customer",
        DELETE_CUSTOMER: "Delete Customer",
        ADD_CUSTOMER_NOTE: "Add Customer Note",

        PRICE_UPDATE: "Price Update",
        UPDATE_PRICE: "Update Price",

        DAILY_CLOSING: "Daily Closing",
        CREATE_DAILY_CLOSING: "Create Daily Closing",
        UPDATE_DAILY_CLOSING: "Update Daily Closing",
        DELETE_DAILY_CLOSING: "Delete Daily Closing",

        EXPORT_REPORT: "Export Report",

        CHANGE_PASSWORD: "Change Password",
        UPDATE_PROFILE: "Update Profile",
        UPDATE_SETTINGS: "Update Settings",

        RESET_SYSTEM: "Reset System",
      },

      modules: {
        Users: "Users",
        Sales: "Sales",
        Inventory: "Inventory",
        Customers: "Customers",
        Branches: "Branches",
        Pricing: "Pricing",
        Expenses: "Expenses",
        Reports: "Reports",
        Waste: "Waste",
        Operations: "Operations",
        Finance: "Finance",
      },

},

    topbar: {
      appName: "A Perfume Story",
      erp: "Management System",
      allBranches: "All Branches",
      allAssignedBranches: "All Assigned Branches",
      selectBranchForOperation: "Select a specific branch to continue",
      english: "English",
      arabic: "Arabic",
      settings: "Settings",
      logout: "Logout",
    },

    branchNames: {
      abbasAkkad1: "Abbas Akkad 1",
      abbasAkkad2: "Abbas Akkad 2",
      abbasAkkad3: "Abbas Akkad 3",
      cityStars: "City Stars",
      cityStars2: "City Stars 2",
      elObour: "El Obour",
      elRehab: "El Rehab",
    },

    dashboard: {
      title: "Dashboard",

      alerts: "Alerts",

      noSales: "No sales data in selected period",
      noAuthorizedBranch: "No authorized branch is available for your account.",

      sales: "Sales",
      orders: "Orders",
      invoices: "Invoices",

      today: "Today",
      todaySales: "Today's Sales",

      profit: "Profit",
      avgMargin: "Avg Margin",
      avgOrder: "Avg Order",
      growth: "Growth",

      branchPerformance: "Branch Performance",
      profitableBranches: "Most Profitable Branches",
      noBranchData: "No branch data",

      fastMoving: "Fast Moving",
      deadStock: "Dead Stock",
      neverSold: "Never Sold",

      recentActivity: "Recent Activity",
      noActivity: "No recent activity",

      criticalStock: "Critical Stock",
      criticalOils: "Critical Oils",
      criticalContainers: "Critical Containers",
      criticalOriginals: "Critical Originals",
      criticalProducts: "Critical Body Products",

      bestBranch: "Best Branch",
      ofTotalSales: "of total sales",
      branches: "branches",

      threshold: "Threshold",
      outOfStock: "Out Of Stock",
      critical: "Critical",
      low: "Low",

      mostProfitableProducts: "Most Profitable Products",
      topSellingProducts: "Top Selling Products",
      unitsSold: "units sold",
      mostConsumedOils: "Most Consumed Oils",
      mostProfitableOils: "Most Profitable Oils",

      branchStock: "Branch Stock",

      executive: {
        title: "Executive overview",
        headline: "Your business, at a glance",
        subtitle: "A focused view of sales, branch performance, targets and operational health.",
        refresh: "Refresh data",
        refreshing: "Refreshing…",
        refreshed: "Updated",
        period: "Reporting period",
        today: "Today",
        last7Days: "Last 7 days",
        thisMonth: "This month",
        lastMonth: "Last month",
        from: "From",
        to: "To",
        allBranches: "All accessible branches",
        allAssignedBranches: "All assigned branches",
        selectedBranch: "Selected branch",
        netSales: "Net sales",
        netSalesNote: "Sales after discounts, less ordinary returns, plus the net exchange difference.",
        salesAfterDiscounts: "Sales after discounts",
        completedInvoices: "Completed invoice totals before refunds.",
        returns: "Refunds and returns",
        refundsByDate: "Attributed to the refund date.",
        invoices: "Invoices",
        invoicesShort: "invoices",
        averageInvoice: "Average invoice",
        averageInvoiceNote: "Ordinary invoice sales after discounts divided by completed invoices, excluding returns and exchange settlements.",
        expenses: "Expenses",
        expensesNote: "Shown separately; not net profit.",
        operationsOverview: "Expenses, waste and employee financial activity",
        operationsOverviewDescription: "Period totals and operational breakdowns within your permitted branch scope.",
        wasteOverview: "Waste quantities",
        wasteOverviewDescription: "Recorded waste by product, branch and reason. Oil and piece counts are kept separate.",
        wasteOperations: "Waste operations",
        wasteOperationsShort: "operations",
        wasteOilQuantity: "Oil waste",
        wastePieceQuantity: "Other item waste",
        wasteTopOils: "Most wasted oils",
        wasteTopItems: "Most wasted items",
        wasteByBranch: "Waste by branch",
        wasteByReason: "Waste by reason",
        otherWasteReason: "Other / unspecified",
        noWaste: "No waste was recorded for this period.",
        noWasteProducts: "No products recorded.",
        noWasteBranches: "No branch waste recorded.",
        noWasteReasons: "No waste reasons recorded.",
        wasteEntriesShort: "entries",
        wasteQuantityNote: "Quantities only. Oil is shown in ML and other products in PCS; no cost is calculated.",
        wasteDataUnavailable: "Waste or product data could not be loaded.",
        openWaste: "Open waste",
        expenseBreakdown: "Expenses overview",
        expenseBreakdownDescription: "Break down recorded expenses by category and branch.",
        openExpenses: "Open expenses",
        expenseTransactions: "transactions",
        expenseToSalesRatio: "Expenses / net sales",
        expenseToSalesNote: "Expense amount divided by net sales.",
        expensePeriodChange: "Change vs previous period",
        transactionsShort: "entries",
        topExpenseCategories: "Highest expense categories",
        expensesByBranch: "Expenses by branch",
        noExpenseCategories: "No expenses recorded for this period.",
        expensesDataUnavailable: "Expense records could not be loaded.",
        loansOverview: "Employee advances",
        loansOverviewDescription: "Recorded advances during the selected period.",
        loanTransactions: "advances",
        employeesShort: "employees",
        topLoanEmployees: "Highest recorded advances by employee",
        loansByBranch: "Recorded advances by branch",
        noLoans: "No advances were recorded for this period.",
        loanDataNote: "Shows advance entries recorded during the period only. Repayments, due dates and outstanding balances are not stored in the current records.",
        loansDataUnavailable: "Advance records could not be loaded.",
        bonusesOverview: "Bonuses & shift bonus",
        bonusesOverviewDescription: "Employee incentives and the shared bonus for everyone working the branch shift during the selected period.",
        bonusTransactions: "incentive entries",
        topBonusEmployees: "Highest recorded incentives by employee",
        bonusesByBranch: "Recorded incentives by branch",
        noBonuses: "No incentives were recorded for this period.",
        noEmployeeBonuses: "No employee bonuses were recorded for this period.",
        bonusDataNote: "Shows incentive entries only. Approval and payment status are not stored in the current records.",
        bonusesDataUnavailable: "Incentive records could not be loaded.",
        alertWasteIncrease: "Waste quantities increased",
        alertWasteIncreaseDetail: "One or more waste units increased by at least 25% versus the previous period.",
        alertExpenseIncrease: "Expenses increased by at least 25%",
        previousPeriod: "Compared with the previous period",
        newCompared: "New in this period",
        salesTrend: "Sales trend",
        salesTrendDescription: "Completed sales and refund activity across the selected period.",
        netSalesLabel: "Net sales",
        salesAfterDiscountsLabel: "Sales after discounts",
        returnsLabel: "Refunds",
        noSalesInRange: "No sales or refund activity in this period.",
        incompleteSalesData: "Sales or returns data could not be loaded. These indicators are hidden to avoid misleading totals.",
        incompleteTargetData: "Target or sales data is incomplete. Target achievement is hidden until all required sources load.",
        incompleteInventoryData: "Inventory or product data could not be loaded. Stock alerts are unavailable.",
        targetProgress: "Target achievement",
        targetProgressDescription: "Branch targets prorated to the selected date range.",
        targetReached: "Target reached",
        inProgress: "In progress",
        achieved: "Achieved",
        target: "Period target",
        remaining: "Remaining",
        noTargetsConfigured: "No branch targets are configured for this period.",
        manageTargets: "Manage targets",
        branchPerformance: "Branch performance",
        branchPerformanceDescription: "Ranked by target achievement, then net sales.",
        noBranchRows: "No branch performance data is available for this period.",
        targetAchievement: "Target",
        noTarget: "No target",
        teamPerformance: "Team performance",
        teamPerformanceDescription: "Salesperson results in your branch scope, ranked by target achievement when configured.",
        myPerformance: "My performance",
        myPerformanceDescription: "Your sales and target progress across your linked employee assignments.",
        noPersonalTarget: "No personal sales target is configured for this period.",
        myTargetDetails: "Open my target details",
        noEmployees: "No salesperson performance data is available for this period.",
        achievedShort: "achieved",
        topProducts: "Top-selling products",
        topProductsDescription: "Ranked by units sold, not revenue or profit.",
        units: "units",
        noProducts: "No product sales are recorded in this period.",
        oilUsage: "Top oil consumption",
        inventoryHealth: "Inventory health",
        inventoryHealthDescription: "Current stock positions across your authorized branch scope.",
        outOfStock: "Out of stock",
        lowStock: "Low / critical stock",
        noCriticalStock: "No low-stock alerts were found in the loaded inventory.",
        openInventory: "Open inventory",
        recentActivity: "Recent activity",
        recentActivityDescription: "Latest sales, refunds and operational movements in this period.",
        activitySale: "Sale recorded",
        activityReturn: "Refund recorded",
        activityExpense: "Expense recorded",
        activityPurchase: "Purchase recorded",
        activityLoan: "Loan recorded",
        activityBonus: "Employee bonus recorded",
        activityBranchDailyBonus: "Branch shift bonus recorded",
        employeeBonusAmount: "Employee bonuses",
        branchDailyBonusAmount: "Branch shift bonus",
        noActivity: "No activity is available for this period.",
        dataWarning: "Some dashboard data could not be loaded.",
        dataWarningDetail: "One or more data sources returned an error. Affected indicators may be incomplete; refresh or review access permissions.",
        periodSummary: "Period summary",
        openReports: "Open detailed reports",
        alertCenter: "Operational alert center",
        alertCenterDescription: "Items that may need management attention right now.",
        noOperationalAlerts: "No operational alerts were found in the available data.",
        alertOutOfStock: "Products out of stock",
        alertOutOfStockDetail: "Review zero-balance items in inventory.",
        alertLowStock: "Low-stock products",
        alertLowStockDetail: "Review products at or below their saved minimum-stock level.",
        alertSalesDrop: "Sales dropped by at least 20%",
        alertClosingMissing: "Today's closing not recorded",
        alertClosingDifference: "Daily closings need review",
        alertClosingDifferenceDetail: "One or more closings show a payment difference or incomplete reconciliation details.",
        alertPendingApprovals: "Transfer requests need your review",
        alertPendingApprovalsDetail: "Open Operations to review actionable requests.",
        paymentMix: "Payment method mix",
        paymentMixDescription: "Sales collected by cash, Visa and InstaPay, including split payments.",
        totalCollected: "Collected from invoices",
        paymentCash: "Cash",
        paymentVisa: "Visa",
        paymentInstapay: "InstaPay",
        refundsByMethod: "Refunds",
        noPaymentData: "No recognized payment-method amounts were recorded.",
        discountReturns: "Discounts and returns",
        discountReturnsDescription: "Monitor discounts granted and refunds processed in this period.",
        totalDiscounts: "Total discounts",
        ofPreDiscountSales: "of pre-discount sales",
        returnRate: "Return rate",
        discountCaution: "Discounts are read from the stored invoice discount field. Legacy records without that field may understate discounts.",
        monthEndForecast: "Estimated month-end sales",
        monthEndForecastNote: "A straight-line estimate based on the current month's average daily net sales; not a guaranteed result.",
        projectedValue: "Projected value",
        branchComparison: "Branch comparison",
        branchComparisonDescription: "Compare sales, average invoice, returns, discounts and expenses across accessible branches.",
        branchName: "Branch",
        hourlySales: "Sales by hour",
        hourlySalesDescription: "Sales and invoice activity by Cairo local hour.",
        peakHour: "Peak hour",
        quietHour: "Lowest active hour",
        noHourlyData: "No timestamped sales were found for this period.",
        reorderSuggestions: "Replenishment suggestions",
        reorderSuggestionsDescription: "Items with 14 days or less of estimated coverage, using the last 30 days of recorded consumption.",
        coverage: "Coverage",
        days: "days",
        noReorderSuggestions: "No fast-moving stock items currently need a 14-day top-up suggestion.",
        reorderDisclaimer: "Suggested quantities target 14 days of estimated usage. They are indicative only and do not create purchase orders.",
        dailyClosingOverview: "Today's daily closing status",
        dailyClosingOverviewDescription: "Per-branch closing status and payment reconciliation for today.",
        viewClosingHistory: "Closing history",
        closingDataUnavailable: "Daily closing data could not be loaded for this account.",
        closingBalanced: "Reconciled",
        closingDifference: "Difference found",
        closingReview: "Needs review",
        closingNotRecorded: "Not recorded yet",
        closingNoActivity: "No sales or returns today",
        pendingApprovals: "Pending transfer approvals",
        pendingApprovalsDescription: "Transfer requests that this account can review.",
        openOperations: "Open Operations",
        actionableRequests: "Requests awaiting your decision",
        noPendingApprovals: "No transfer requests are waiting for your review.",
        approvalsUnavailable: "Transfer request status could not be loaded.",
        averageInvoiceShort: "Avg. invoice",
        refundsShort: "refunds",
        accountingNote: "Accounting note: Net sales = completed invoice totals after discounts minus refunds attributed to their processing date. Expenses are shown separately and are not presented as net profit.",
      },
    },

    activity: {
      sale: "Sale",
      return: "Return",
      partialReturn: "Partial Return",
      invoiceCancelled: "Invoice Cancelled",
    },

    common: {
      details:"Details",
      clearFilters: "Clear Filters",
      clearAll: "Clear All",
      clear: "Clear",
      history:"History",
      search: "Search...",

      from: "From",
      to: "To",

      fromDate: "From Date",
      toDate: "To Date",

      date: "Date",

      all: "All",

      add: "Add",
      edit: "Edit",
      delete: "Delete",
      save: "Save",
      cancel: "Cancel",
      close: "Close",

      confirm: "Confirm",
      confirmAction: "Are you sure?",

      processing: "Processing...",
      loading: "Loading...",
      creating: "Creating...",

      success: "Success",
      warning: "Warning",
      error: "Something went wrong",

      retry: "Retry",
      refresh: "Refresh",
      done: "Done",

      show: "Show",
      hide: "Hide",

      active: "Active",
      inactive: "Inactive",
      disabled: "Disabled",
      disable: "Disable",
      activate: "Activate",

      available: "Available",
      notAvailable: "Not Available",

      quantity: "Quantity",
      qty: "Qty",

      amount: "Amount",
      price: "Price",

      note: "Note",

      name: "Name",
      email: "Email",
      password: "Password",

      branch: "Branch",
      user: "User",

      status: "Status",
      actions: "Actions",

      records: "Records",

      noData: "No data found",
      notFound: "Not found",

      page: "Page",
      prev: "Prev",
      next: "Next",

      archive: "Archive",
      restore: "Restore",

      yes: "Yes",
      no: "No",

      excel: "Excel",
      exportExcel: "Export Excel",
      pdf: "PDF",

      currency: "EGP",

      cash: "Cash",
      visa: "Visa",
      instapay: "Instapay",

      lowStock: "Low Stock",
      outOfStock: "Out of Stock",

      max: "Max",
      ml: "ml",

      unknown: "Unknown",

      days: "days",

      updated: "Updated successfully",

      back: "Back",},

    subCategories: {
      french: "French",
      oriental: "Oriental",
      body: "Body",
      original: "Original",
      containers: "Containers",
    },

    navigation: {
      main: "Main",
      management: "Management",
      operations: "Operations",

      dashboard: "Dashboard",
      sales: "Sales",
      expenses: "Expenses",
      returns: "Returns",

      inventory: "Inventory",
      purchases: "Purchases",
      waste: "Waste",
      pricing: "Pricing",

      reports: "Reports",

      customers: "Customers",
      branches: "Branches",
      users: "Users",

      logs: "Logs",
      settings: "Settings",
    },

    operations: {
      title: "Operations",
      productCreated:"Product Created",
      productArchived:"Product Archived",
      productRestored:"Product Restored",
      transfer: "Transfer",
      adjust: "Adjust Inventory",

      fromBranch: "From Branch",
      toBranch: "To Branch",

      selectProduct: "Select Product",

      product: "Product",
      products: "Products",
      addProduct: "Add Product",
      productsManagement: "Products Management",

      available: "Available",
      quantity: "Quantity",

      reason: "Reason (optional)",
      type: "Type",

      increase: "Increase",
      decrease: "Decrease",

      activityLog: "Activity Log",

      noResults: "No results found",
      noChanges: "No changes detected",

      exceedStock: "Exceeds available quantity",
      notEnoughStock: "Not enough stock ❌",
      sameBranch: "Cannot transfer to the same branch ❌",

      loadingTransfer: "Transferring...",
      loadingAdjust: "Adjusting...",

      transferSuccess: "Transfer completed successfully 🔥",
      submitTransferRequest: "Submit transfer request",
      submittingTransferRequest: "Submitting request...",
      transferRequestSuccess: "Transfer request submitted. Stock was not changed.",
      transferRequests: "Transfer requests",
      myTransferRequests: "My transfer requests",
      stockNotChangedUntilApproval: "Stock will only change after an authorized approval.",
      transferApprovalHelp: "Review pending requests. Stock is rechecked before approval.",
      transferDate: "Effective transfer date",
      transferDateHint: "Choose the date the stock physically moved. Future dates are not allowed.",
      backdatedTransfer: "Backdated transfer",
      backdatedTransferNotice: "This request is dated before it is being registered and will be highlighted for reviewers.",
      backdatedTransferOwnerNotice: "This transfer will be recorded with an earlier effective date and highlighted in the history.",
      requestCreatedAt: "Request registered",
      transferRegisteredAt: "Registered at",
      searchTransferHistory: "Search product, branch, user or transfer ID...",
      activityTypeLabel: "Operation type",
      allActivityTypes: "All operation types",
      transfersOnly: "Transfers only",
      adjustmentsOnly: "Inventory adjustments only",
      dateFrom: "Date from",
      dateTo: "Date to",
      backdatedOnly: "Backdated transfers only",
      clearTransferFilters: "Clear filters",
      invalidTransferDate: "Enter a valid transfer date.",
      futureTransferDate: "Transfer date cannot be in the future.",
      noTransferRequests: "No transfer requests found",
      pending: "Pending",
      approved: "Approved",
      rejected: "Rejected",
      requestedBy: "Requested by",
      approvedBy: "Approved by",
      rejectedBy: "Rejected by",
      approveRequest: "Approve",
      rejectRequest: "Reject",
      transferRequestApproved: "Transfer request approved and stock updated.",
      transferRequestRejected: "Transfer request rejected. Stock was not changed.",
      transferRequestAlreadyProcessed: "This transfer request has already been processed.",
      transferOwnDecisionDenied: "You cannot approve or reject your own request.",
      transferOwnerApprovalOnly: "Only the Owner can review a Supervisor request.",
      transferBranchAccessDenied: "You cannot transfer stock from this branch.",
      transferSourceUnavailable: "The source branch is unavailable.",
      transferDestinationUnavailable: "The destination branch is unavailable.",
      transferProductUnavailable: "The selected product is unavailable.",

      undo: "Undo",
      undoSuccess: "Undo successful",

      alreadyReversed: "This operation has already been reversed",

      invalidInventoryState: "Invalid inventory state",

      fillRequiredFields: "Please fill all required fields",

      productAlreadyExists: "Product already exists",

      confirmArchive: "Are you sure you want to archive this product?",

      invalidReverseTransfer: "This transfer cannot be reversed",

      invalidReverseOperation: "This operation cannot be reversed",

      invalidQuantity: "Invalid quantity",

      reverse: "Reverse",
    },

    system: {
      name: "A Perfume Story",
      subtitle: "ERP System",
    },
        cart: {
      title: "Cart",

      price: "Price",

      empty: "Cart Empty",

      subtotal: "Subtotal",
      discount: "Discount",
      total: "Total",

      add: "Add To Cart",
      added: "Added 🔥",

      checkout: "Checkout",
      clear: "Clear Cart",

      seller: "Seller",
      selectSeller: "Select Seller",
      noSellers: "No Sellers",
    },

    employees: {
      employee: "Employee",
      selectEmployee: "Select Employee",

      noEmployees: "No employees found",
    },

    expenses: {
      title: "Expenses Management",
      subtitle: "Manage Expenses, Loans & Bonuses",

      tabs: {
        expenses: "Expenses",
        expensesSubtitle: "Manage branch expenses",

        loans: "Loans",
        loansSubtitle: "Manage employee loans",

        bonus: "Bonuses",
        bonusSubtitle: "Manage employee bonuses and the shared branch shift bonus",
      },

      filters: {
        allCategories: "All Categories",
        allEmployees: "All Employees",
      },

      add: "Add Expense",
      addExpense: "Add Expense",
      addLoan: "Add Loan",
      addBonus: "Add Bonus",
      branchDailyTarget: "Branch Daily Bonus",
      branchDailyTargetDescription: "Record the total shared bonus for everyone working the branch shift; it is not allocated to employees individually.",
      addBranchDailyTarget: "Add Branch Daily Bonus",
      editBranchDailyTarget: "Edit Branch Daily Bonus",
      noBranchDailyTargets: "No branch daily bonus recorded for this branch during this period.",
      operationDate: "Operation Date",

      editExpense: "Edit Expense",
      editLoan: "Edit Loan",
      editBonus: "Edit Bonus",

      amount: "Amount",
      note: "Note",

      category: "Category",
      newCategory: "New Category",

      totalExpenses: "Total Expenses",
      totalLoans: "Total Loans",
      totalBonuses: "Total Bonuses",
      totalTransactions: "Transactions",

      averageExpense: "Average Expense",
      averageLoan: "Average Loan",
      largestLoan: "Largest Loan",

      topCategory: "Top Category",

      noExpenses: "No expenses yet",
      noLoans: "No Loans",
      noBonuses: "No Bonuses",

      enterAmount: "Enter amount",

      totalEmployees: "Total Employees",
      selectEmployee: "Select employee",
    },

    waste: {
  title: "Waste",
  subtitle: "Record and monitor wasted stock",

  add: "Add Waste",
  addItem: "Add Item",
  addItems: "Add items first",

  success: "Waste recorded successfully",
  product: "Product",
  productNotFound: "Product not found",
  qtyExceeded: "Quantity exceeds stock",

  selectBranch: "Please select a branch first",

  type: "Waste Type",
  selectType: "Select waste type",

  types: {
    tester: "Tester",
    atasheh: "Atasheh",
    damage: "Waste / Damage",
    other: "Other",
  },

  notes: "Notes",
  otherNotesPlaceholder: "Enter the reason or notes",
  otherNotesRequired: "Please enter the reason or notes",
  availableStock:"Available Stock",
  totalWastedQuantity: "Total wasted quantity",

  totalOperations: "Total Operations",
  totalQuantity: "Total Quantity",
  todayWaste: "Today's Waste",

  history: "Waste History",

  noWaste: "No waste records yet",
  noWasteDescription:
    "Waste transactions will appear here once recorded",

  removeItem: "Remove Item",

      topWasteType: "Top Waste Type",
      operations: "Operations",},

    customer: {
      customer: "Customer",

      title: "Customers",

      info: "Customer Info",

      name: "Customer Name",
      phone: "Phone",

      noName: "No Name",

      type: "Type",

      avgOrder: "Avg Order",

      inactive: "Inactive customer",

      totalSpent: "Total Spent",
      grossRevenue: "Gross Revenue",
      refunded: "Refunded",
      netSpending: "Net Spending",

      orders: "Orders",
      purchases: "Purchases",

      lastVisit: "Last Visit",
      latestVisit: "Latest Visit",

      noPurchases: "No purchases yet",

      whatsapp: "WhatsApp",

      notesTags: "Notes & Tags",
      addTag: "Add Tag",
      saveNotes: "Save Notes",
      addCustomerNotes: "Add customer notes...",

      searchCustomers: "Search by name or phone...",

      mostSpending: "Most Spending",
      mostOrders: "Most Orders",

      new: "New",
      loyal: "Loyal",
      vip: "VIP",
      elite: "Elite",
    },

    products: {
      title: "Products",

      categoriesLabel: "Categories",

      search: "Search product...",

      noProducts: "No products found",

      select: "Select product",

      french: "French",
      oriental: "Oriental",
      body: "Body",
      original: "Original",
      musk: "Musk",

      container: "Container",

      oil: "Oil",
      cream: "Cream",
      makhmaria: "Makhmaria",

      ready: "Ready",
      standard: "Standard",

      chooseType: "Choose Type",
      chooseGrade: "Choose Grade",
      chooseContainer: "Choose Container",

      availableOptions: "Available Options",

      bottle: "Bottle",
      box: "Box",
      samples: "Samples",
      sample: "Sample",

      pureOil: "Pure Oil",

      available: "Available",

      size: "Size",

      inStock: "In stock",
      lowStock: "Low stock",
      outOfStock: "Out of stock",
      low: "Low",

      oilQty: "Oil quantity (ml)",

      addProduct: "Add Product",
      editProduct: "Edit Product",
      createProduct: "Create Product",

      productName: "Product Name",
      productType: "Product Type",

      category: "Category",

      selectCategory: "Select Category",
      selectSubCategory: "Select SubCategory",
      selectType: "Select Type",

      oilCategory: "Oil Category",
      selectOilCategory: "Select Oil Category",

      pricingTier: "Pricing Tier",
      selectPricingTier: "Select Pricing Tier",

      containerType: "Container Type",

      costPrice: "Cost Price",
      sellingPrice: "Selling Price",

      minStock: "Minimum Stock Alert",

      archivedProducts: "Archived Products",
      noArchivedProducts: "No archived products",

      types: {
        product: "Product",
        original: "Original",
        oil: "Oil",
        container: "Container",
        packaging: "Packaging",
      },

      categoriesMap: {
        cream: "Cream",
        makhmaria: "Makhmaria",
        original: "Original",

      },

      oilCategories: {
        french: "French",
        oriental: "Oriental",
        musk: "Musk",
      },

      pricing: {
        french: "French",
        orientalA: "Oriental A",
        orientalB: "Oriental B",
        orientalC: "Oriental C",
        tahara: "Tahara",
        rumman: "Rumman",
        crystal: "Crystal",
      },
      categories:{
        makhmaria:"Makhmaria"
      ,
        original: "Original",},
      subCategories: {
        cream:"Cream",


        bottle: "Bottle",
        box: "Box",
        sample: "Sample",
        makhmaria: "Makhmaria",}
    ,
      enterOilQty: "Enter oil quantity",
      noPrice: "No price for this product",
      name: "Name",},

        payment: {
      method: "Payment Method",
      cash: "Cash",
      visa: "Visa",
      instapay: "Instapay",
      exchange: "Exchange",
    },

    customers: {
      customer: "Customer",
    },

    invoice: {
      invoice: "Invoice",
      details: "Invoice Details",

      item: "Item",
      quantity: "Quantity",
      price: "Price",
      total: "Total",

      salesType: "Sales Type",
      cash: "Cash",
      credit: "Credit",
    },

    invoices: {
      title: "Invoices",
      subtitle: "Manage and track all sales invoices",

      view: "View Invoices",
      select: "Select invoice",

      number: "Invoice Number",
      invoice: "Invoice",

      saleType: "Sale Type",
      saleDate: "Sale Date",
      createdAt: "Created At",

      total: "Total",
      date: "Date",

      search: "Search by name / phone...",

      refunded: "Refunded",
      partialRefunded: "Partial Refunded",
      partialReturnStatus: "Partially Returned / Exchanged",
      completed: "Completed",
      cancelled: "Cancelled",

      refund: "Refund",
      exchange: "Exchange",

      refundItems: "Refund Items",
      confirmRefund: "Confirm Refund",

      returnedItems: "Returned Items",

      refundSuccess: "Refund completed successfully",
      cancelSuccess: "Invoice cancelled successfully",

      closed: "Invoice fully refunded",

      selectQty: "Select quantity",
      maxRefundExceeded: "Quantity exceeds available amount",

      salesName: "Seller",
      enteredBy: "Entered by",

      type: "Invoice Type",
      sale: "Sale",
      returnResale: "Return Resale",
      exchangeReplacement: "Exchange Replacement",
      mixed: "Mixed",

      cancelReason: "Cancellation Reason",
      refundInfo: "Refund Information",
      activityHistory: "Activity History",

      filter: {
        sales: "Filter by sales",
      },

      cancelWarning: "Are you sure you want to cancel this invoice?",
      print: "Print Invoice",
      exchangeTitle: "Exchange invoice",
      exchangeReturnItems: "Items the customer returns",
      exchangeReplacementItems: "Replacement items",
      exchangeSelected: "selected",
      exchangeReturnHint: "Choose the items and quantities to return from this invoice.",
      exchangeSearchInvoiceItems: "Search invoice items...",
      exchangeSearchProducts: "Search products or categories...",
      exchangeGrossOriginalValue: "List value before discounts",
      exchangeReturnQuantity: "Return quantity",
      exchangeAvailable: "Available",
      exchangeNoQuantityAvailable: "No quantity available",
      exchangePreviouslyReturned: "Returned before",
      exchangeReturnCredit: "Value of returned items",
      exchangeReplacementHint: "Choose any available product, size, or category as a replacement.",
      exchangeAllCategories: "All",
      exchangeReadyProduct: "Ready-made",
      exchangeBlendedProduct: "Blended",
      exchangePureOil: "Pure oil",
      exchangeChooseSize: "Choose size",
      exchangeNoProducts: "No matching products found.",
      exchangeProduct: "Product",
      exchangeCartTitle: "Replacement selection",
      exchangeItemsCount: "items",
      exchangeFromReturnedStock: "From returned blended stock",
      exchangeNoReplacementItems: "Add at least one replacement item.",
      exchangeReturnedStock: "Available returned items",
      exchangeSearchReturnedStock: "Search returned items...",
      exchangeItemDiscount: "Piece discount",
      exchangeSettlement: "Cash settlement",
      exchangeReplacementValue: "Replacement value",
      exchangeItemDiscounts: "Piece discounts",
      exchangeInvoiceDiscount: "Invoice discount (Owner)",
      exchangeCustomerPays: "Customer pays",
      exchangeCashRefund: "Cash refund to customer",
      exchangeNoCashDifference: "No cash difference",
      exchangeCashOnlyDifference: "Only the price difference is collected or refunded in cash.",
      exchangeDiscountNote: "Piece discounts are optional (up to EGP 50 per piece). Only the Owner can apply an invoice-level discount.",
      exchangePreviousCount: "Previous exchanges on this invoice",
      exchangeFirstTime: "First exchange on this invoice",
      exchangeConfirm: "Confirm exchange",
      exchangeSuccess: "Exchange completed successfully",
      exchangeInsufficientStock: "Insufficient stock",
      exchangeReturnedAlreadyAdded: "This returned item is already in the replacement list.",
      exchangeReturnedItemUnavailable: "This returned item is no longer available for resale.",
      exchangeInvoiceUnavailable: "The selected invoice is not available for exchange.",
      exchangeSelectBothSides: "Select at least one returned item and one replacement item.",
      exchangeEmployeeMissing: "The invoice salesperson is missing. Reload the invoice and try again.",
      exchangeNotConfirmed: "The server did not confirm the exchange.",
      exchangeChooseSecondOil: "Choose the second oil",
      exchangeNoSecondOil: "No matching oils available.",
      exchangeNoInvoiceItems: "No invoice items found.",
      exchangeHistoryTitle: "Exchange",
      exchangeReturnedItems: "Returned",
      exchangeReplacementInvoice: "Replacement invoice",
      activityOperation: "operation",
      activityOperations: "operations",
    },

    inventory: {
      title: "Inventory",

      stock: "Stock",
      addStock: "Add Stock",

      productsAvailable: "Products Available",

      lowStock: "Low Stock",
      outOfStock: "Out of Stock",

      oil: "Oil",
      container: "Container",
      product: "Product",
      original: "Original",
    },

    reports: {
      title: "Reports",

      sales: "Sales",
      invoices: "Invoices",
      expenses: "Expenses Report",
      profits: "Profits",

      dateFrom: "From",
      dateTo: "To",

      exportByBranch: "Export by Branch",

      best: "Best Branch",
      worst: "Worst Branch",

      salesOverTime: "Sales Over Time",
      spendingTrend: "Spending Trend",

      topProducts: "Top Products",
      topCustomers: "Top Customers",

      oilUsage: "Oil Usage",

      netRevenue: "Net Revenue",

      insights: "Insights",
    },

    sales: {
      totalSales: "Total Sales",
    },

    returns: {
      title: "Returns",
      subtitle: "Track all returned and exchanged items",

      total: "Total Returns",

      totalRefunds: "Total Refunds",
      cashRefunds: "Cash Refunds",
      visaRefunds: "Visa Refunds",
      instapayRefunds: "Instapay Refunds",

      invoice: "Invoice",
      product: "Product",
      type: "Type",

      items: "Returned Items",

      returned: "Returned",
      sold: "Resold",

      refund: "Refund",
      exchange: "Exchange",

      container: "Container",

      search: "Search by invoice, product or branch...",

      noReturns: "No returns yet",

      selectReturn: "Select a return to view details",
      selectReturnDescription:
        "Click any return to view its details.",
    },

    users: {
      title: "Users",
      subtitle: "Manage users and permissions",

      addUser: "Add User",

      search: "Search users",

      user: "User",
      sales: "Seller",

      role: "Role",
      branch: "Branches",

      admin: "Admin",
      employee: "Employee",

      permissions: "Permissions",

      single: "User",},

       roles: {
      owner: "Owner",
      manager: "Manager",
      supervisor: "Supervisor",
      branchManager: "Branch Manager",
      assistantManager: "Assistant Manager",
      seller: "Seller",
      sales: "Sales",
    },

    branches: {
      title: "Branches",
      subtitle: "Manage company branches",

      all: "All Branches",
      single: "Branch",
      branch: "Branch",

      select: "Select a branch first",

      search: "Search branches...",

      add: "Add Branch",
      addBranch: "Add Branch",
      editBranch: "Edit Branch",

      manageBranches: "Manage branches and employees",

      empty: "No branches found",

      activeBranches: "Active Branches",

      salesToday: "Sales Today",

      users: "Users",
      employees: "Employees",
      employeeName: "Employee Name",
      addEmployee: "Add Employee",
      removeEmployee: "Remove employee",

      archiveConfirm: "Archive {{name}} ?",

      abbasAkkad1: "Abbas Akkad 1",
      abbasAkkad2: "Abbas Akkad 2",
      abbasAkkad3: "Abbas Akkad 3",
      cityStars: "City Stars",
      elObour: "El Obour",
      elRehab: "El Rehab",

      validation: {
        nameRequired: "Branch name is required",
      },

      fields: {
        name: "Branch Name",
        code: "Code",
        phone: "Phone",
        manager: "Manager",
        address: "Address",
      },
    },

    settings: {
      title: "Settings",
      language: "Language",
      systemName: "ERP System",
    },

    stockEntry: {
      title: "Stock Entry",
      subtitle: "Add products to inventory",

      cart: "Purchase Cart",
      emptyCart: "Cart is empty",

      addButton: "Add to Inventory",
      addItem: "Add Item",

      addProductsToCart:
        "Start adding products to create a purchase.",

      searchProduct: "Search product...",

      quantity: "Quantity",
      items: "Items",
      totalQty: "Total Quantity",

      history: "History",

      noData: "No entries yet",

      duplicateWarning:
        "Duplicate products detected, continue?",

      invalidQty:
        "Quantity must be greater than 0",

      selectBranch:
        "Please select a branch",

      selectBranchFirst:
        "Please select a branch first.",

      addItemsFirst:
        "Add items first",

      savePurchase:
        "Save Purchase",

      purchaseSaved:
        "Purchase saved successfully.",

      purchaseSaveFailed:
        "Failed to save purchase.",

      totalQuantity: "Total Quantity",
    },

    greetings: {
      morning: "Good Morning",
      afternoon: "Good Afternoon",
      evening: "Good Evening",
      welcome: "Welcome back",
    },

    dailyClosing: {
      title: "Daily Closing",
      subtitle: "Daily financial summary",

      summary: "Closing Summary",

      latest: "Latest",

      totalSales: "Total Sales",
      salesTotal: "Total Sales",

      invoices: "Invoices",
      invoice: "Invoice",
      invoiceCount: "Invoices",

      refunds: "Refunds",
      refundsTable: "Refunds",
      refundsOnly: "Refunds",

      expenses: "Expenses",
      expensesTable: "Expenses",
      expensesOnly: "Expenses",

      loans: "Loans",
      loansOnly: "Loans",

      bonuses: "Employee Bonuses",
      branchDailyTargets: "Branch Daily Bonus",
      bonusesOnly: "Employee Bonuses",

      expectedCash: "Expected Cash",
      actualCash: "Actual Cash",

      expected: "Expected",
      actual: "Actual",

      difference: "Difference",

      cashMatched: "Cash Matched",
      matched: "Cash Matched",
      matchedCount: "Matched",

      cashOver: "Over",
      cashShortage: "Cash Shortage",

      highestCash: "Highest Cash",
      highestDiff: "Highest Difference",

      reconciliation:
        "Cash Reconciliation",

      cashSales: "Cash Sales",

      cash: "Cash",
      cashOnly: "Cash",

      visa: "Visa",
      instapay: "Instapay",

      amount: "Amount",
      qty: "Qty",

      product: "Product",

      category: "Category",

      note: "Note",
      notes: "Notes",
      notesTitle: "Notes",

      writeNotes:
        "Write notes...",

      branch: "Branch",
      user: "User",

      status: "Status",

      createdAt: "Created At",
      time: "Time",

      search: "Search...",

      noData: "No data found today",

      reviewClosings:
        "Review all branch closings",

      closings: "Closings",

      shortages: "Shortages",

      historyTitle:
        "Daily Closing History",

      saveClosing:
        "Save Closing",

      saving: "Saving...",

      closeDailyCash:
        "Close Daily Cash",

      enterActualCash:
        "Enter actual cash amount",

      alreadyClosed:
        "Already Closed",

      dailyAlreadyClosed:
        "Daily already closed",

      dailyClosingSaved:
        "Daily closing saved",

      completed:
        "Daily closing already completed",

      somethingWentWrong:
        "Something went wrong",
    },


    purchaseMovement: {
      timeline: "Stock Movement Timeline",
      noMovements: "No purchase movements found",
      timelineError: "Could not load purchase movements",
      historyError: "Could not load purchase history",
      movementDetailsUnavailable: "Historical stock movement details are unavailable for this purchase.",
      undoDetailsUnavailable: "This purchase's historical undo movement is not linked in the stock records.",
      stockMovements: "Stock movements",
      movementType: "Movement type",
      purchaseMovement: "Purchase",
      undoMovement: "Purchase undo",
      reference: "Purchase reference",
      beforeQuantity: "Before quantity",
      afterQuantity: "After quantity",
      unavailable: "Unavailable",
      loadMore: "Load more",
    },
      dir: "ltr",
    categories: {
      body: "Body",

      containers: "Containers",

      french: "French",

      oriental: "Oriental",

      original: "Original",
    },
  },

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
      english: "English",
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
        netSalesNote: "المبيعات بعد الخصم مطروحًا منها المرتجعات العادية، مضافًا إليها صافي فرق الاستبدالات.",
        salesAfterDiscounts: "المبيعات بعد الخصم",
        completedInvoices: "إجمالي الفواتير المكتملة قبل خصم المرتجعات.",
        returns: "المرتجعات والمبالغ المستردة",
        refundsByDate: "تُنسب إلى تاريخ تنفيذ المرتجع.",
        invoices: "عدد الفواتير",
        invoicesShort: "فاتورة",
        averageInvoice: "متوسط الفاتورة",
        averageInvoiceNote: "مبيعات الفواتير العادية بعد الخصم مقسومة على عدد الفواتير المكتملة، دون تأثير المرتجعات أو تسويات الاستبدال.",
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
        wasteQuantityNote: "الكميات فقط: الزيوت بالملليلتر ML وباقي الأصناف بالقطعة PCS، دون احتساب أي تكلفة.",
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
        bonusesOverview: "الحوافز وبونص الشيفت",
        bonusesOverviewDescription: "إجمالي حوافز الموظفين والبونص الجماعي لموظفي الشيفت خلال الفترة المحددة.",
        bonusTransactions: "حافز",
        topBonusEmployees: "أعلى الحوافز المسجلة حسب الموظف",
        bonusesByBranch: "الحوافز المسجلة حسب الفرع",
        noBonuses: "لا توجد حوافز مسجلة خلال هذه الفترة.",
        noEmployeeBonuses: "لا توجد حوافز موظفين مسجلة خلال هذه الفترة.",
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
        activityBonus: "تسجيل حافز موظف",
        activityBranchDailyBonus: "تسجيل بونص الشيفت",
        employeeBonusAmount: "حوافز الموظفين",
        branchDailyBonusAmount: "بونص الشيفت",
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
        paymentMixDescription: "المبيعات المحصلة نقدًا أو Visa أو InstaPay، بما فيها الفواتير ذات الدفع المقسّم.",
        totalCollected: "إجمالي تحصيل الفواتير",
        paymentCash: "نقدي",
        paymentVisa: "Visa",
        paymentInstapay: "InstaPay",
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

      excel: "Excel",
      pdf: "PDF",

      currency: "EGP",

      cash: "كاش",
      visa: "فيزا",
      instapay: "انستاباي",

      lowStock: "مخزون منخفض",
      outOfStock: "نفد",

      max: "الحد الأقصى",
      ml: "مل",

      unknown: "غير معروف",

      days: "أيام",

      updated: "تم التعديل بنجاح",

      back: "رجوع",
      exportExcel: "تصدير Excel",},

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
        EXCHANGE_INVOICE: "استبدال فاتورة",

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
        DELETE_EXPENSE: "إلغاء مصروف",
        CANCEL_EXPENSE: "إلغاء مصروف",

        CREATE_LOAN: "إضافة سلفة",
        ADD_LOAN: "إضافة سلفة",
        UPDATE_LOAN: "تعديل سلفة",
        DELETE_LOAN: "إلغاء سلفة",
        CANCEL_LOAN: "إلغاء سلفة",

        CREATE_BONUS: "إضافة حافز",
        ADD_BONUS: "إضافة حافز",
        UPDATE_BONUS: "تعديل حافز",
        DELETE_BONUS: "إلغاء حافز",
        CANCEL_BONUS: "إلغاء حافز",
        DELETE_BRANCH_DAILY_TARGET: "إلغاء حافز فرع يومي",
        CANCEL_BRANCH_DAILY_BONUS: "إلغاء حافز فرع يومي",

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
        bonusSubtitle: "إدارة حوافز الموظفين والبونص الجماعي للشيفت",
      },

      filters: {
        allCategories: "كل التصنيفات",
        allEmployees: "كل الموظفين",
      },

      add: "إضافة مصروف",
      addExpense: "إضافة مصروف",
      addLoan: "إضافة سلفة",
      addBonus: "إضافة حافز",
      branchDailyTarget: "بونص يومي للفرع",
      branchDailyTargetDescription: "تسجيل إجمالي البونص المخصص لجميع الموظفين الموجودين في الشيفت، دون توزيعه على الموظفين بشكل فردي.",
      addBranchDailyTarget: "إضافة بونص يومي للفرع",
      editBranchDailyTarget: "تعديل بونص الفرع اليومي",
      noBranchDailyTargets: "لا يوجد بونص يومي مسجل لهذا الفرع في الفترة المحددة.",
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

      new: "NEW",
      loyal: "LOYAL",
      vip: "VIP",
      elite: "ELITE",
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

      oilQty: "كمية الزيت (ml)",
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
      },
    },

    payment: {
      method: "طريقة الدفع",
      cash: "كاش",
      visa: "فيزا",
      instapay: "انستاباي",
      exchange: "استبدال",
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
      exchangeReplacement: "فاتورة بديل استبدال",
      mixed: "مختلطة",

      refunded: "مرتجع بالكامل",
      partialRefunded: "مرتجع جزئي",
      partialReturnStatus: "استرجاع / استبدال جزئي",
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
      exchangeTitle: "استبدال الفاتورة",
      exchangeReturnItems: "الأصناف اللي العميل هيرجعها",
      exchangeReplacementItems: "الأصناف البديلة",
      exchangeSelected: "محدد",
      exchangeReturnHint: "حدد الأصناف والكميات المطلوب إرجاعها من الفاتورة دي.",
      exchangeSearchInvoiceItems: "ابحث في أصناف الفاتورة...",
      exchangeSearchProducts: "ابحث عن منتج أو كاتيجوري...",
      exchangeGrossOriginalValue: "السعر قبل الخصومات",
      exchangeReturnQuantity: "الكمية المرتجعة",
      exchangeAvailable: "المتاح",
      exchangeNoQuantityAvailable: "لا توجد كمية متاحة",
      exchangePreviouslyReturned: "تم إرجاعه سابقًا",
      exchangeReturnCredit: "قيمة الأصناف المرتجعة",
      exchangeReplacementHint: "اختار أي منتج أو حجم أو كاتيجوري كبديل.",
      exchangeAllCategories: "الكل",
      exchangeReadyProduct: "منتج جاهز",
      exchangeBlendedProduct: "منتج مخلوط",
      exchangePureOil: "زيت خام",
      exchangeChooseSize: "اختار الحجم",
      exchangeNoProducts: "مفيش منتجات مطابقة للبحث.",
      exchangeProduct: "منتج",
      exchangeCartTitle: "الأصناف البديلة المختارة",
      exchangeItemsCount: "أصناف",
      exchangeFromReturnedStock: "من مخزون المنتجات المخلوطة المرتجعة",
      exchangeNoReplacementItems: "أضف منتج بديل واحد على الأقل.",
      exchangeReturnedStock: "منتجات مرتجعة متاحة للبيع",
      exchangeSearchReturnedStock: "ابحث في المنتجات المرتجعة...",
      exchangeItemDiscount: "خصم القطعة",
      exchangeSettlement: "التسوية النقدية",
      exchangeReplacementValue: "قيمة المنتجات البديلة",
      exchangeItemDiscounts: "خصومات القطع",
      exchangeInvoiceDiscount: "خصم إجمالي الفاتورة (المالك)",
      exchangeCustomerPays: "العميل يدفع",
      exchangeCashRefund: "نرد للعميل نقدًا",
      exchangeNoCashDifference: "لا يوجد فرق نقدي",
      exchangeCashOnlyDifference: "اللي بيتقبض أو يترد نقدًا هو فرق السعر فقط.",
      exchangeDiscountNote: "خصم القطعة اختياري بحد أقصى 50 جنيه للقطعة. خصم إجمالي الفاتورة متاح للمالك فقط.",
      exchangePreviousCount: "عدد مرات الاستبدال السابقة على الفاتورة",
      exchangeFirstTime: "أول عملية استبدال على الفاتورة",
      exchangeConfirm: "تأكيد الاستبدال",
      exchangeSuccess: "تم الاستبدال بنجاح",
      exchangeInsufficientStock: "الكمية غير متاحة في المخزون",
      exchangeReturnedAlreadyAdded: "المنتج المرتجع ده مضاف بالفعل في قائمة البدائل.",
      exchangeReturnedItemUnavailable: "المنتج المرتجع ده مبقاش متاح للبيع.",
      exchangeInvoiceUnavailable: "الفاتورة المحددة مش متاحة للاستبدال.",
      exchangeSelectBothSides: "حدد صنف مرتجع واحد على الأقل ومنتج بديل واحد على الأقل.",
      exchangeEmployeeMissing: "بيانات البائع في الفاتورة غير مكتملة. حدّث الفاتورة وحاول تاني.",
      exchangeNotConfirmed: "السيرفر لم يؤكد تسجيل عملية الاستبدال.",
      exchangeChooseSecondOil: "اختار الزيت التاني",
      exchangeNoSecondOil: "مفيش زيوت مطابقة متاحة.",
      exchangeNoInvoiceItems: "مفيش أصناف في الفاتورة.",
      exchangeHistoryTitle: "عملية استبدال",
      exchangeReturnedItems: "الأصناف المرتجعة",
      exchangeReplacementInvoice: "فاتورة البديل",
      activityOperation: "عملية",
      activityOperations: "عمليات",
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

      bonuses: "حوافز الموظفين",
      branchDailyTargets: "بونص الفرع اليومي",
      bonusesOnly: "حوافز الموظفين",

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
      dir: "rtl",}
};
