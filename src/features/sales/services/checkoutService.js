import { httpsCallable } from "firebase/functions";
import { functions } from "../../../firebaseFunctions";

/**
 * Checkout writes are performed by the callable backend so inventory,
 * invoice numbering, returned-item resale, customer counters and stock
 * movements are committed together by Firestore Admin transactions.
 */
export const processCheckout = async (payload = {}) => {
  if (!Array.isArray(payload.cart) || payload.cart.length === 0) {
    throw new Error("الكارت فاضي ");
  }
  if (!payload.branchToUse || ["all", "__all_assigned__"].includes(payload.branchToUse)) {
    throw new Error("اختار فرع الأول ");
  }

  const createSale = httpsCallable(functions, "createSale");
  const result = await createSale({
    cart: payload.cart,
    branchToUse: payload.branchToUse,
    total: payload.total,
    subtotal: payload.subtotal,
    itemDiscountTotal: payload.itemDiscountTotal,
    discount: payload.discount,
    paymentMethod: payload.paymentMethod,
    payments: payload.payments,
    customerName: payload.customerName,
    customerPhone: payload.customerPhone,
    employeeId: payload.employeeId,
    employeeName: payload.employeeName,
    saleDate: payload.saleDate || null,
  });

  if (!result.data?.success || !result.data?.invoiceNumber) {
    throw new Error("لم يتم تأكيد حفظ الفاتورة من الخادم");
  }
  return result.data.invoiceNumber;
};
