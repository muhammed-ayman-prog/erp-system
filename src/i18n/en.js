// Split locale dictionary. Keep keys and values in sync with the source dictionary.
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
        RESET_USER_PASSWORD: "Reset User Password",
        CREATE_MONTHLY_TARGET: "Create Monthly Target",
        UPDATE_MONTHLY_TARGET: "Update Monthly Target",
        REOPEN_DAILY_CLOSING: "Reopen Daily Closing",
        LOGIN_SUCCESS: "Login Success",
        LOGIN_FAILED: "Login Failed",
        LOGOUT: "Logout",

        CREATE_INVOICE: "Create Invoice",
        UPDATE_INVOICE: "Update Invoice",
        CANCEL_INVOICE: "Cancel Invoice",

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

        CREATE_LOAN: "Create Loan",
        ADD_LOAN: "Add Loan",
        UPDATE_LOAN: "Update Loan",
        DELETE_LOAN: "Cancel Loan",

        CREATE_BONUS: "Create Bonus",
        ADD_BONUS: "Add Bonus",
        UPDATE_BONUS: "Update Bonus",
        DELETE_BONUS: "Cancel Incentive",
        ADD_BRANCH_DAILY_TARGET: "Add Branch Daily Bonus",
        UPDATE_BRANCH_DAILY_TARGET: "Update Daily Branch Incentive",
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
      madinty: "Madinty",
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
        totalSales: "Total sales including exchange difference",
        totalSalesNote: "Ordinary sales plus the signed net exchange difference, counted once.",
        exchangeDifference: "Exchange difference",
        exchangeDifferenceNote: "{count} exchange operations; shown for clarity and already included in total sales.",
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
        totalCollected: "Total collected",
        paymentCash: "Cash",
        paymentVisa: "Visa",
        paymentInstapay: "InstaPay",
        refundsByMethod: "Refunds and exchange refunds",
        exchangeCollectedByMethod: "Exchange difference collected",
        exchangeRefundedByMethod: "Exchange difference refunded",
        noPaymentData: "No recognized payment-method amounts were recorded.",
        incompletePaymentsData: "Payment breakdown is unavailable until sales, returns, and exchanges finish loading.",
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
      remove: "Remove",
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
      pcs: "pcs",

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
      exportSuccess: "Report exported successfully",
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
      bonusHistoryTitle: "Bonus History",
      bonusType: "Bonus type",
      employeeBonusType: "Employee incentive",
      branchBonusType: "Daily branch incentive",
      sharedBranchIncentive: "Shared branch incentive",
      status: "Status",
      activeRecord: "Active",
      cancelledRecord: "Cancelled",
      cancelRecord: "Cancel",
      confirmCancelExpense: "Cancel this expense? Its record will be retained without financial effect.",
      confirmCancelLoan: "Cancel this loan? Its record will be retained without affecting the loan balance.",
      confirmCancelBonus: "Cancel this employee incentive? Its record will be retained without financial effect.",
      confirmCancelBranchDailyBonus: "Cancel this daily branch incentive? Its record will be retained without financial effect.",
      cancellationReasonPrompt: "Enter a cancellation reason (optional):",
      expenseCancelled: "Expense cancelled. Its record has been retained.",
      loanCancelled: "Loan cancelled. Its record has been retained.",
      bonusCancelled: "Employee incentive cancelled. Its record has been retained.",
      branchDailyBonusCancelled: "Daily branch incentive cancelled. Its record has been retained.",
      businessDayStatusChecking: "Checking business-day status",
      closedDayActionsDisabled: "Editing and cancellation are unavailable because this business day is closed.",

      selectBranchForBonus: "Select a specific branch to record this bonus",
      branch: "Branch",
      addBonus: "Add Bonus",
      branchDailyTarget: "Daily Branch Incentive",
      branchDailyTargetDescription: "Record the daily incentive for the branch without allocating it to individual employees.",
      addBranchDailyTarget: "Add Daily Branch Incentive",
      editBranchDailyTarget: "Edit Daily Branch Incentive",
      noBranchDailyTargets: "No daily branch incentive recorded for this branch during this period.",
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
      tier: "Customer tier",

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
        muskTahara: "Musk Tahara",
        muskRumman: "Musk Rumman",
        muskCrystal: "Musk Crystal",
        halfTola: "Half Tola",
        tola: "Tola",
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
      partialRefunded: "Partially refunded",
      partialReturnStatus: "Partially returned",
      exchanged: "Exchanged",
      partiallyExchanged: "Partially exchanged",
      completed: "Completed",
      cancelled: "Cancelled",

      refund: "Refund",
      exchange: "Exchange",

      refundItems: "Refund Items",
      confirmRefund: "Confirm Refund",

      returnedItems: "Returned Items",
      returnedAndExchanged: "Returned and exchanged",
      activityOperation: "operation",
      activityOperations: "operations",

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
      mixed: "Mixed",

      cancelReason: "Cancellation Reason",
      refundInfo: "Refund Information",
      activityHistory: "Activity History",

      filter: {
        sales: "Filter by sales",
      },

      cancelWarning: "Are you sure you want to cancel this invoice?",
      financialSummary: "Financial summary",
      paymentBreakdown: "Payment method breakdown",
      paymentMethod: "Payment method",
      ordinarySales: "Regular sales",
      paymentBreakdownNote: "Net movement includes exchange differences by payment method. The exchange details below are informational and are not added again.",
      exchangeMerchandiseSummary: "Exchange merchandise summary",
      exchangeSummary: "Exchange summary",
      exchangeCount: "Exchange operations",
      exchangeReturnCreditTotal: "Returned-item credit",
      exchangeReplacementTotal: "Replacement value",
      exchangeCashCollected: "Total difference collected",
      exchangeCashRefunded: "Total difference refunded",
      exchangeCollectedByMethod: "Difference collected",
      exchangeRefundedByMethod: "Difference refunded",
      exchangeNetDifference: "Net exchange difference",
      exchangeReplacement: "Exchange Replacement",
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
      exchangeSettlement: "Exchange difference settlement",
      exchangeSettlementMethod: "Settlement method",
      exchangeSettlementMethodHint: "Choose how the price difference is collected or refunded.",
      exchangeCollectMethod: "Collection method",
      exchangeRefundMethod: "Refund method",
      exchangeReplacementValue: "Replacement value",
      exchangeItemDiscounts: "Piece discounts",
      exchangeInvoiceDiscount: "Invoice discount (Owner)",
      exchangeCustomerPays: "Customer pays",
      exchangeCashRefund: "Refund the difference to the customer",
      exchangeNoCashDifference: "No difference due",
      exchangeCashOnlyDifference: "Only the price difference is collected or refunded using the selected payment method.",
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
      cancelReasons: {
        select: "Select a cancellation reason...",
        customerRequest: "Customer request",
        invoiceEntryError: "Invoice entry error",
        productError: "Product error",
        priceError: "Price error",
        paymentMethodError: "Payment method error",
        duplicateInvoice: "Duplicate invoice",
        other: "Other...",
        customPlaceholder: "Enter the cancellation reason...",
      },
      print: "Print Invoice",},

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
      subtitle: "Track ordinary returns; exchanges appear in invoice history",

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

      single: "User",
      resetPassword: "Reset Password",
      generateTemporaryPassword: "Generate temporary password",
      setPasswordManually: "Set password manually",
      temporaryPasswordDescription: "APS will generate a secure random password. Copy it and share it with the user securely.",
      temporaryPassword: "Temporary password",
      temporaryPasswordNotice: "The user will be required to create a personal password the next time they sign in.",
      copyPassword: "Copy password",
      copied: "Copied",
      passwordCopyFailed: "Could not copy the password. Select and copy it manually.",
      confirmReset: "Confirm reset",
      passwordResetSuccess: "The password was reset successfully. The user must create a new password when they sign in.",
      passwordResetFailed: "Could not reset the password. Check your connection and try again.",
      newPassword: "New password",
      confirmPassword: "Confirm password",
      passwordLengthError: "Password must contain between 8 and 128 characters.",
      passwordMismatch: "The passwords do not match.",
      passwordLengthHint: "Use at least 8 characters.",
      forcePasswordTitle: "Create a new password",
      forcePasswordDescription: "Your system administrator reset your account password. Before using APS, create a new personal password.",
      saveNewPassword: "Save new password",
      passwordChangeFailed: "Could not save the new password. Please try again.",
      passwordChangeSessionExpired: "Your sign-in session expired. Sign in again using the temporary password.",
      signOutInstead: "Sign out instead",
      changeEmail: "Change email",
      requestEmailChange: "Request email change",
      currentEmail: "Current email",
      newEmail: "New email address",
      pendingEmail: "Pending email",
      emailChangeRequestDescription: "The current email remains active until the user verifies ownership of the new address. The user will sign in with the current email, enter their current password, and confirm the link sent to the new inbox.",
      emailChangeRequestSent: "The request was saved. The user must sign in to APS with the current email and password, then verify the new address from the email link.",
      emailChangeRequestFailed: "Could not request the email change. Please try again.",
      emailChangeInvalid: "Enter a valid email address.",
      emailChangeRealInboxRequired: "Use a real inbox. Internal @aps.com addresses cannot receive verification emails.",
      emailChangeSameAddress: "The new email must be different from the current email.",
      emailChangeAlreadyUsed: "This email address is already used by another account.",
      emailChangeRequiredTitle: "Verify your new email address",
      emailChangeRequiredDescription: "Your administrator requested an email change for this account. Verify that you own the new address before continuing to APS.",
      currentPassword: "Current password",
      emailChangePasswordHint: "For security, confirm your current password before we send the verification link.",
      sendEmailVerification: "Send verification email",
      emailChangeVerificationSent: "Verification email sent. Open the link in the new inbox, then return here and check verification.",
      emailChangeCheckInbox: "Check the new inbox, including the spam folder. After opening the verification link, return to this screen.",
      checkEmailVerification: "I've verified — check now",
      resendEmailVerification: "Resend verification email",
      emailChangeNotVerified: "The new email has not been verified yet. Open the verification link first.",
      emailChangeComplete: "The email was verified and updated. Sign in again using the new email address and your existing password.",
      emailChangeCompleteFailed: "The email is verified, but APS could not finish updating the profile. Try checking again or contact the system administrator.",
      emailChangeSendFailed: "Could not send the verification email. Please try again.",
      emailChangeWrongPassword: "The current password is incorrect. Try again.",
      emailChangeTooManyRequests: "Too many attempts. Wait a moment before trying again.",
      emailChangeNetworkError: "Connection problem. Check your internet and try again.",
      emailChangePasswordRequired: "Enter your current password first.",
    },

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
      cityStars2: "City Stars 2",
      madinty: "Madinty",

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
      exchangeCount: "Exchange operations",
      invoice: "Invoice",
      invoiceCount: "Invoices",

      refunds: "Refunds",
      refundsTable: "Refunds",
      refundsOnly: "Refunds",
      exchangeDifference: "Exchange Difference",
      totalSalesNote: "Ordinary sales plus the signed net exchange difference, without counting the replacement invoice twice.",
      exchangeDifferenceNote: "Shown for clarity only; this amount is already included in total sales and tender movement.",

      expenses: "Expenses",
      expensesTable: "Expenses",
      expensesOnly: "Expenses",

      loans: "Loans",
      loansOnly: "Loans",

      bonuses: "Employee Bonuses",
      bonusesOnly: "Employee Bonuses",
      branchDailyTargets: "Daily Branch Incentive",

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
};
