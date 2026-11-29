import { httpsCallable } from "firebase/functions";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../../../firebaseDb";
import { functions } from "../../../firebaseFunctions";

export default async function handlePartialRefund({
  loading,
  setLoading,
  selectedInvoice,
  refundItems,
  refundPaymentMethod,
  setInvoices,
  setSelectedInvoice,
  setRefundItems,
  setShowRefundPopup,
  setPreviousReturns,
  t,
  toast,
  getKey,
}) {
  if (loading || !selectedInvoice?.id) return;
  const validItems = (refundItems || []).filter((item) => Number(item.refundQty) > 0);
  if (!validItems.length) {
    toast.error(t("invoices.selectQty"));
    return;
  }

  setLoading(true);
  try {
    const partialRefund = httpsCallable(functions, "partialRefund");
    const response = await partialRefund({
      invoiceId: selectedInvoice.id,
      refundPaymentMethod: refundPaymentMethod || "cash",
      items: validItems.map((item) => ({
        key: getKey(item),
        refundQty: Number(item.refundQty),
      })),
    });

    const refund = response.data?.refund;
    if (!response.data?.success || !refund) {
      throw new Error("لم يؤكد الخادم تسجيل المرتجع");
    }

    const changes = {
      refundedQty: refund.refundedQty,
      refundedMl: refund.refundedMl,
      refundedAmount: refund.refundedAmount,
      refundedGrossAmount: refund.refundedGrossAmount,
      refundedDiscountAmount: refund.refundedDiscountAmount,
      returnedTotal: refund.refundedAmount,
      newTotal: refund.newTotal,
      hasRefund: true,
    };

    setInvoices?.((previous) => previous.map((sale) =>
      sale.id === selectedInvoice.id ? { ...sale, ...changes } : sale
    ));
    setSelectedInvoice?.((previous) => previous ? { ...previous, ...changes } : previous);
    setShowRefundPopup?.(false);
    setRefundItems?.([]);
    toast.success(t("invoices.refundSuccess"));

    // Refresh the returns list after the callable has committed. A read-refresh
    // failure must not make the already committed refund appear unsuccessful.
    try {
      const returnsQuery = query(
        collection(db, "returns"),
        where("invoiceDocId", "==", selectedInvoice.id),
        where("branchId", "==", selectedInvoice.branchId)
      );
      const snapshot = await getDocs(returnsQuery);
      setPreviousReturns?.(snapshot.docs.map((doc) => doc.data()));
    } catch (refreshError) {
      console.warn("Refund saved; returns list refresh failed:", refreshError);
    }
  } catch (error) {
    console.error("Partial refund error:", error);
    toast.error(error?.message || t("common.error"));
  } finally {
    setLoading(false);
  }
}
