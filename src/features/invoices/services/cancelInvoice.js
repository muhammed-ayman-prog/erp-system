import { httpsCallable } from "firebase/functions";
import { functions } from "../../../firebaseFunctions";

export default async function handleCancel({
  inv,
  reason,
  t,
  toast,
  setInvoices,
  setCancelling,
}) {
  if (!inv?.id || inv.status === "cancelled") return;
  setCancelling?.(true);

  try {
    const cancelInvoice = httpsCallable(functions, "cancelInvoice");
    await cancelInvoice({
      invoiceId: inv.id,
      reason: String(reason || "").trim(),
    });

    setInvoices?.((previous) => previous.map((sale) =>
      sale.id === inv.id
        ? { ...sale, status: "cancelled", cancelReason: String(reason || "").trim() }
        : sale
    ));
    toast.success(t("invoices.cancelSuccess"));
  } catch (error) {
    console.error("Cancel invoice error:", error);
    const code = error?.code || "";
    const message = error?.message || "";

    if (message.includes("INVOICE_ALREADY_CANCELLED") || code.endsWith("failed-precondition") && message.toLowerCase().includes("already")) {
      toast.error("الفاتورة ملغاة بالفعل.");
    } else if (message.includes("INVOICE_HAS_REFUND")) {
      toast.error("لا يمكن إلغاء فاتورة تم عليها Refund سابق.");
    } else if (message.includes("INVOICE_NOT_FOUND") || code.endsWith("not-found")) {
      toast.error("الفاتورة غير موجودة.");
    } else if (message.includes("RETURNED_ITEM_SOLD_BY_ANOTHER_INVOICE")) {
      toast.error("العبوة دي مباعة من فاتورة تانية، ومينفعش ترجعها من الفاتورة دي.");
    } else {
      toast.error(message || t("common.error"));
    }
  } finally {
    setCancelling?.(false);
  }
}
