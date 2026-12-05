import { formatInteger } from "../../../../utils/numberFormat";
import { useMemo, useState } from "react";
import { Minus, Plus, Search, Trash2, X } from "lucide-react";

import AppButton from "../../../../components/ui/AppButton";
import { theme } from "../../../../theme";
import { useTranslate } from "../../../../useTranslate";
import toast from "../../../../utils/localizedToast";
import { updatePurchaseService } from "../../services/purchasesService";

function normalizeItems(items = []) {
  return items
    .map((item) => ({
      productId: String(item.productId || ""),
      quantity: Number(item.quantity),
    }))
    .sort((a, b) => a.productId.localeCompare(b.productId));
}

function areItemsEqual(left, right) {
  return JSON.stringify(normalizeItems(left)) === JSON.stringify(normalizeItems(right));
}

export default function PurchaseEditForm({ purchase, productsMap = {}, onCancel, onSaved }) {
  const { t, lang } = useTranslate();
  const [draft, setDraft] = useState(() => (purchase.items || []).map((item) => ({
    productId: item.productId,
    quantity: String(item.quantity ?? ""),
  })));
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const locale = lang === "ar" ? "ar-EG" : "en-US";

  const availableProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return Object.values(productsMap)
      .filter((product) => product && product.id &&
        product.archived !== true && product.isArchived !== true &&
        !["archived", "inactive", "disabled"].includes(String(product.status || "").toLowerCase()))
      .filter((product) => !term || [product.name, product.id, product.code]
        .some((value) => String(value || "").toLowerCase().includes(term)))
      .slice(0, 8);
  }, [productsMap, search]);

  const totalQuantity = draft.reduce((sum, item) => {
    const quantity = Number(item.quantity);
    return sum + (Number.isFinite(quantity) && quantity > 0 ? quantity : 0);
  }, 0);
  const isDirty = !areItemsEqual(
    purchase.items || [],
    draft.map((item) => ({ productId: item.productId, quantity: Number(item.quantity) }))
  );
  const hasInvalidQuantity = draft.some((item) =>
    !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0
  );

  const updateQuantity = (productId, value) => {
    setDraft((current) => current.map((item) =>
      item.productId === productId ? { ...item, quantity: value } : item
    ));
    setError("");
  };

  const addProduct = (product) => {
    setDraft((current) => {
      const existing = current.find((item) => item.productId === product.id);
      if (existing) {
        return current.map((item) => item.productId === product.id
          ? { ...item, quantity: String(Math.max(0, Number(item.quantity) || 0) + 1) }
          : item);
      }
      if (current.length >= 100) return current;
      return [...current, { productId: product.id, quantity: "1" }];
    });
    setSearch("");
    setError("");
  };

  const removeProduct = (productId) => {
    if (draft.length <= 1) {
      setError(t("stockEntry.purchaseEditKeepOneItem"));
      return;
    }
    setDraft((current) => current.filter((item) => item.productId !== productId));
    setError("");
  };

  const handleSave = async () => {
    if (saving || !isDirty) return;
    if (!draft.length) {
      setError(t("stockEntry.purchaseEditKeepOneItem"));
      return;
    }
    if (hasInvalidQuantity) {
      setError(t("stockEntry.invalidQty"));
      return;
    }

    const items = draft.map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity),
    }));

    try {
      setSaving(true);
      setError("");
      const result = await updatePurchaseService({
        purchaseId: purchase.id,
        expectedVersion: Math.max(1, Number(purchase.version) || 1),
        items,
      });
      toast.success(t("stockEntry.purchaseEditSuccess"));
      onSaved?.({ items, version: result.version, updatedAt: result.updatedAtMillis ? new Date(result.updatedAtMillis) : new Date() });
    } catch (saveError) {
      console.error("Failed to update purchase", saveError);
      const message = String(saveError?.message || "").toLowerCase();
      if (message.includes("insufficient available stock")) {
        setError(t("stockEntry.purchaseEditStockInsufficient"));
      } else if (saveError?.code === "functions/aborted" || message.includes("changed after it was opened")) {
        setError(t("stockEntry.purchaseEditConflict"));
      } else if (message.includes("undone purchase")) {
        setError(t("stockEntry.purchaseEditUndone"));
      } else {
        setError(t("stockEntry.purchaseEditFailed"));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 850, color: theme.colors.text }}>
            {t("stockEntry.editPurchase")}
          </div>
          <div style={{ marginTop: 4, color: theme.colors.textSecondary, fontSize: 13 }}>
            {t("stockEntry.purchaseEditHint")}
          </div>
        </div>
        <AppButton variant="secondary" onClick={onCancel} disabled={saving} startIcon={<X size={16} />}>
          {t("common.cancel")}
        </AppButton>
      </div>

      <div style={{ border: `1px solid ${theme.colors.border}`, borderRadius: 16, background: theme.colors.card, padding: 14, display: "grid", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: theme.colors.text }}>
          <Search size={17} color={theme.colors.primary} />
          {t("stockEntry.addProductToPurchase")}
        </div>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("stockEntry.searchProduct")}
          aria-label={t("stockEntry.searchProduct")}
          style={{ width: "100%", minHeight: 44, boxSizing: "border-box", border: `1px solid ${theme.colors.border}`, borderRadius: 11, padding: "0 13px", background: theme.colors.background, color: theme.colors.text, outlineColor: theme.colors.primary }}
        />
        {search.trim() && (
          <div style={{ display: "grid", gap: 6 }}>
            {availableProducts.length === 0 && (
              <div style={{ padding: 10, color: theme.colors.textSecondary, fontSize: 13 }}>{t("common.noData")}</div>
            )}
            {availableProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                disabled={saving}
                onClick={() => addProduct(product)}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, textAlign: "start", padding: "10px 12px", borderRadius: 11, border: `1px solid ${theme.colors.border}`, background: theme.colors.background, color: theme.colors.text, cursor: "pointer" }}
              >
                <span style={{ minWidth: 0 }}>
                  <strong style={{ display: "block", fontSize: 13 }}>{product.name || product.id}</strong>
                  <span style={{ fontSize: 11, color: theme.colors.textSecondary }}>{product.id}</span>
                </span>
                <Plus size={17} color={theme.colors.primary} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <strong style={{ color: theme.colors.text }}>{t("stockEntry.itemsInInvoice")}</strong>
        <span style={{ color: theme.colors.textSecondary, fontSize: 12 }}>{formatInteger(draft.length, locale)} {t("stockEntry.items")}</span>
      </div>

      <div style={{ display: "grid", gap: 9 }}>
        {draft.map((item) => {
          const product = productsMap[item.productId];
          return (
            <div key={item.productId} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 140px 40px", alignItems: "center", gap: 10, padding: 12, border: `1px solid ${theme.colors.border}`, borderRadius: 14, background: theme.colors.card }}>
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: "block", color: theme.colors.text, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis" }}>{product?.name || item.productId}</strong>
                <span style={{ display: "block", marginTop: 3, color: theme.colors.textSecondary, fontSize: 11 }}>{item.productId}</span>
              </div>
              <div
                aria-label={`${t("common.quantity")} ${product?.name || item.productId}`}
                style={{ display: "grid", gridTemplateColumns: "30px minmax(58px, 1fr) 30px", alignItems: "center", gap: 2, width: 140, minWidth: 140, boxSizing: "border-box", direction: "ltr", border: `1px solid ${theme.colors.border}`, borderRadius: 10, padding: 4, background: theme.colors.background }}
              >
                <button type="button" aria-label={`${t("common.quantity")} -`} disabled={saving} onClick={() => updateQuantity(item.productId, String(Math.max(1, (Number(item.quantity) || 1) - 1)))} style={{ border: 0, borderRadius: 7, background: "transparent", color: theme.colors.textSecondary, display: "grid", placeItems: "center", width: 30, height: 32, padding: 0, cursor: "pointer" }}><Minus size={13} /></button>
                <input
                  type="number"
                  min="0.001"
                  step="any"
                  value={item.quantity}
                  disabled={saving}
                  onChange={(event) => updateQuantity(item.productId, event.target.value)}
                  aria-label={`${t("common.quantity")} ${product?.name || item.productId}`}
                  style={{ display: "block", boxSizing: "border-box", minWidth: 58, width: "100%", maxWidth: "100%", height: 32, margin: 0, padding: "0 2px", border: 0, borderRadius: 6, outline: 0, appearance: "textfield", WebkitAppearance: "none", textAlign: "center", direction: "ltr", background: "transparent", color: theme.colors.text, fontSize: 14, lineHeight: 1, fontWeight: 850, fontVariantNumeric: "tabular-nums" }}
                />
                <button type="button" aria-label={`${t("common.quantity")} +`} disabled={saving} onClick={() => updateQuantity(item.productId, String((Number(item.quantity) || 0) + 1))} style={{ border: 0, borderRadius: 7, background: "transparent", color: theme.colors.primary, display: "grid", placeItems: "center", width: 30, height: 32, padding: 0, cursor: "pointer" }}><Plus size={13} /></button>
              </div>
              <button type="button" aria-label={t("common.delete")} disabled={saving} onClick={() => removeProduct(item.productId)} style={{ width: 38, height: 38, display: "grid", placeItems: "center", borderRadius: 10, border: `1px solid color-mix(in srgb, ${theme.colors.danger} 30%, transparent)`, color: theme.colors.danger, background: "transparent", cursor: "pointer" }}><Trash2 size={16} /></button>
            </div>
          );
        })}
        {draft.length === 0 && (
          <div style={{ padding: 24, borderRadius: 14, border: `1px dashed ${theme.colors.border}`, color: theme.colors.textSecondary, textAlign: "center" }}>
            {t("stockEntry.emptyCart")}
          </div>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: 14, borderRadius: 14, background: theme.colors.cardSoft }}>
        <div>
          <div style={{ fontSize: 12, color: theme.colors.textSecondary }}>{t("stockEntry.totalQuantity")}</div>
          <strong style={{ display: "block", marginTop: 3, fontSize: 22, color: theme.colors.primary }}>{formatInteger(totalQuantity, locale)}</strong>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <AppButton variant="secondary" disabled={saving} onClick={onCancel}>{t("common.cancel")}</AppButton>
          <AppButton disabled={saving || !isDirty || hasInvalidQuantity || draft.length === 0} loading={saving} onClick={handleSave}>
            {t("stockEntry.saveChanges")}
          </AppButton>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ padding: "11px 13px", borderRadius: 11, border: "1px solid color-mix(in srgb, var(--aps-danger) 30%, transparent)", background: "var(--aps-danger-soft)", color: "var(--aps-danger)", fontSize: 13, fontWeight: 650 }}>
          {error}
        </div>
      )}
    </section>
  );
}
