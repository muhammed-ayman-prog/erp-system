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
        DELETE_EXPENSE: "Delete Expense",

        CREATE_LOAN: "Create Loan",
        ADD_LOAN: "Add Loan",
        UPDATE_LOAN: "Update Loan",
        DELETE_LOAN: "Delete Loan",

        CREATE_BONUS: "Create Bonus",
        ADD_BONUS: "Add Bonus",
        UPDATE_BONUS: "Update Bonus",
        DELETE_BONUS: "Delete Bonus",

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
        bonusSubtitle: "Manage employee bonuses",
      },

      filters: {
        allCategories: "All Categories",
        allEmployees: "All Employees",
      },

      add: "Add Expense",
      addExpense: "Add Expense",
      addLoan: "Add Loan",
      addBonus: "Add Bonus",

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
      mixed: "Mixed",

      cancelReason: "Cancellation Reason",
      refundInfo: "Refund Information",
      activityHistory: "Activity History",

      filter: {
        sales: "Filter by sales",
      },

      cancelWarning: "Are you sure you want to cancel this invoice?",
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

      bonuses: "Bonuses",
      bonusesOnly: "Bonuses",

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
      dashboard: "الشاشة الرئيسية",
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

      dashboard: "الرئيسية",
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
        bonusSubtitle: "إدارة حوافز الموظفين",
      },

      filters: {
        allCategories: "كل التصنيفات",
        allEmployees: "كل الموظفين",
      },

      add: "إضافة مصروف",
      addExpense: "إضافة مصروف",
      addLoan: "إضافة سلفة",
      addBonus: "إضافة حافز",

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

      cancelWarning: "هل تريد إلغاء هذه الفاتورة؟",},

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
