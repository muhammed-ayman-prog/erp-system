import { httpsCallable } from "firebase/functions";
import { functions } from "../../../firebaseFunctions";

/**
 * Reverse a complete sale + refund chain through the owner-only backend
 * transaction. Firestore records are never deleted from the client.
 */
export async function reverseSaleRefund({ invoiceId, reason } = {}) {
  if (!invoiceId || typeof invoiceId !== "string") {
    throw new Error("رقم الفاتورة غير صالح");
  }
  if (!reason || typeof reason !== "string" || !reason.trim()) {
    throw new Error("اكتب سبب عكس العملية");
  }

  const callable = httpsCallable(functions, "reverseSaleRefund");
  const result = await callable({
    invoiceId,
    reason: reason.trim().slice(0, 500),
  });

  if (!result.data?.success) {
    throw new Error("لم يتم تأكيد تنفيذ عكس العملية من الخادم");
  }
  return result.data;
}
