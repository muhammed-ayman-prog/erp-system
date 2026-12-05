import { formatInteger } from "../../../utils/numberFormat";
import { X } from "lucide-react";
import { useTranslate } from "../../../useTranslate";
export default function
CriticalItemModal({
  selectedCriticalItem,
  setSelectedCriticalItem
}) {
  const { t, lang } = useTranslate();

  if (!selectedCriticalItem)
    return null;

  return (
  <div
    onClick={() =>
      setSelectedCriticalItem(null)
    }

    style={{
      position: "fixed",
      inset: 0,
      background: "color-mix(in srgb, var(--aps-text) 40%, transparent)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 9999
    }}
  >

        <div onClick={(e) => e.stopPropagation()}
         style={{
          background: "var(--aps-surface)",
          borderRadius: 16,
          padding: 20,
          width: 400,
          maxHeight: "80vh",
          overflowY: "auto"
        }}>

          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 15
          }}>
            <h4>
              {t("dashboard.branchStock")}
            </h4>
            <h3>
              {selectedCriticalItem.name}
            </h3>

            <button
              type="button"
              className="aps-icon-button"
              aria-label={t("common.close")}
              onClick={() => setSelectedCriticalItem(null)}
            >
              <X size={18} />
            </button>
          </div>

          {selectedCriticalItem.branchDetails
            ?.sort((a, b) => a.qty - b.qty)
            .map((b, i) => (

              <div
                key={i}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "10px 0",
                  borderBottom: "1px solid var(--aps-surface-soft)"
                }}
              >
                <span>{b.branch}</span>

                <strong style={{
                  color:
                    b.qty <= 0
                      ? "var(--aps-danger)"
                      : "var(--aps-brand-500)"
                }}>
                  {formatInteger(b.qty, lang)}
                </strong>
              </div>
          ))}

        </div>
    </div>
  );
}