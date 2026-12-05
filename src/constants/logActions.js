export const LOG_ACTIONS = {

  // ======================
  // Auth
  // ======================
  LOGIN_SUCCESS: "LOGIN_SUCCESS",
  LOGIN_FAILED: "LOGIN_FAILED",
  LOGOUT: "LOGOUT",
  CHANGE_PASSWORD: "CHANGE_PASSWORD",
  UPDATE_PROFILE: "UPDATE_PROFILE",

  // ======================
  // Users
  // ======================
  CREATE_USER: "CREATE_USER",
  UPDATE_USER: "UPDATE_USER",
  DELETE_USER: "DELETE_USER",
  TOGGLE_USER_STATUS: "TOGGLE_USER_STATUS",
  RESET_USER_PASSWORD: "RESET_USER_PASSWORD",

  // ======================
  // Customers
  // ======================
  CREATE_CUSTOMER: "CREATE_CUSTOMER",
  UPDATE_CUSTOMER: "UPDATE_CUSTOMER",
  DELETE_CUSTOMER: "DELETE_CUSTOMER",
  ADD_CUSTOMER_NOTE: "ADD_CUSTOMER_NOTE",

  // ======================
  // Sales
  // ======================
  CREATE_INVOICE: "CREATE_INVOICE",
  UPDATE_INVOICE: "UPDATE_INVOICE",
  CANCEL_INVOICE: "CANCEL_INVOICE",

  // ======================
  // Returns
  // ======================
  PARTIAL_REFUND: "PARTIAL_REFUND",
  RETURN_RESALE: "RETURN_RESALE",

  // ======================
  // Inventory
  // ======================
  TRANSFER_STOCK: "TRANSFER_STOCK",
  CREATE_TRANSFER_REQUEST: "CREATE_TRANSFER_REQUEST",
  APPROVE_TRANSFER_REQUEST: "APPROVE_TRANSFER_REQUEST",
  REJECT_TRANSFER_REQUEST: "REJECT_TRANSFER_REQUEST",
  UNDO_TRANSFER: "UNDO_TRANSFER",
  ADJUST_STOCK: "ADJUST_STOCK",
  UNDO_ADJUSTMENT: "UNDO_ADJUSTMENT",
  EDIT_ACTIVITY: "EDIT_ACTIVITY",

  // ======================
  // Products
  // ======================
  CREATE_PRODUCT: "CREATE_PRODUCT",
  UPDATE_PRODUCT: "UPDATE_PRODUCT",
  DELETE_PRODUCT: "DELETE_PRODUCT",
  ARCHIVE_PRODUCT: "ARCHIVE_PRODUCT",
  RESTORE_PRODUCT: "RESTORE_PRODUCT",

  // ======================
  // Pricing
  // ======================
  PRICE_UPDATE: "PRICE_UPDATE",

  // ======================
  // Purchases
  // ======================
  CREATE_PURCHASE: "CREATE_PURCHASE",
  UPDATE_PURCHASE: "UPDATE_PURCHASE",
  UPDATE_PURCHASE_ITEM: "UPDATE_PURCHASE_ITEM",
  DELETE_PURCHASE: "DELETE_PURCHASE",
  UNDO_PURCHASE: "UNDO_PURCHASE",

  // ======================
  // Waste
  // ======================
  CREATE_WASTE: "CREATE_WASTE",
  UPDATE_WASTE: "UPDATE_WASTE",
  DELETE_WASTE: "DELETE_WASTE",

  // ======================
  // Expenses
  // ======================
  CREATE_EXPENSE: "CREATE_EXPENSE",
  UPDATE_EXPENSE: "UPDATE_EXPENSE",
  DELETE_EXPENSE: "DELETE_EXPENSE",
  CANCEL_EXPENSE: "CANCEL_EXPENSE",

  // ======================
  // Loans
  // ======================
  CREATE_LOAN: "CREATE_LOAN",
  UPDATE_LOAN: "UPDATE_LOAN",
  DELETE_LOAN: "DELETE_LOAN",
  CANCEL_LOAN: "CANCEL_LOAN",

  // ======================
  // Bonuses
  // ======================
  CREATE_BONUS: "CREATE_BONUS",
  UPDATE_BONUS: "UPDATE_BONUS",
  DELETE_BONUS: "DELETE_BONUS",
  CANCEL_BONUS: "CANCEL_BONUS",
  ADD_BRANCH_DAILY_TARGET: "ADD_BRANCH_DAILY_TARGET",
  UPDATE_BRANCH_DAILY_TARGET: "UPDATE_BRANCH_DAILY_TARGET",
  CANCEL_BRANCH_DAILY_BONUS: "CANCEL_BRANCH_DAILY_BONUS",

  // ======================
  // Branches
  // ======================
  CREATE_BRANCH: "CREATE_BRANCH",
  UPDATE_BRANCH: "UPDATE_BRANCH",
  ARCHIVE_BRANCH: "ARCHIVE_BRANCH",
  RESTORE_BRANCH: "RESTORE_BRANCH",
  ENABLE_BRANCH: "ENABLE_BRANCH",
  DISABLE_BRANCH: "DISABLE_BRANCH",

  // ======================
  // Daily Closing
  // ======================
  CREATE_DAILY_CLOSING: "CREATE_DAILY_CLOSING",
  UPDATE_DAILY_CLOSING: "UPDATE_DAILY_CLOSING",
  DELETE_DAILY_CLOSING: "DELETE_DAILY_CLOSING",

  // ======================
  // Reports
  // ======================
  EXPORT_REPORT: "EXPORT_REPORT",

  // ======================
  // Settings
  // ======================
  UPDATE_SETTINGS: "UPDATE_SETTINGS",
  RESET_SYSTEM: "RESET_SYSTEM"
};