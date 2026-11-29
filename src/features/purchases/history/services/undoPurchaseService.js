import { httpsCallable } from "firebase/functions";
import { functions } from "../../../../firebaseFunctions";

export async function undoPurchaseService(purchase) {
  if (!purchase?.id) {
    throw new Error("Invalid purchase");
  }

  if (purchase.undone) {
    throw new Error("Already undone");
  }

  const undoPurchase = httpsCallable(functions, "undoPurchase");
  const result = await undoPurchase({ purchaseId: purchase.id });
  return result.data;
}
