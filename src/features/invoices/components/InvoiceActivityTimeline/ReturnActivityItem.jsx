import { formatInteger } from "../../../../utils/numberFormat";
import AppBadge from "../../../../components/ui/AppBadge";
import { useTranslate } from "../../../../useTranslate";
import { localizeProductCategory } from "../../../../utils/productLabels";
import { getReturnAmount } from "../../../../utils/returnAmount.js";

export default function ReturnActivityItem({
  item,
  theme,
}) {
  const { t, lang } = useTranslate();
  const isOil =
    (item.container || item.containerType || "")
      .toLowerCase() === "oil";

  const refundAmount = getReturnAmount(item);

  return (
    <div
      style={{
        padding: theme.spacing.md,
        borderTop: `1px dashed ${theme.colors.border}`,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: theme.spacing.md,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div
            style={{
              fontWeight: 700,
              marginBottom: 4,
            }}
          >
            {item.productName}
          </div>

          {item.containerName && (
            <div
              style={{
                color: theme.colors.textSecondary,
                fontSize: 12,
              }}
            >
              {localizeProductCategory(item.containerName || item.containerType || item.container, t)}
            </div>
          )}
        </div>

        <AppBadge variant="primary">
          {`${formatInteger(item.quantity, lang)}${isOil ? ` ${t("common.ml")}` : ""}`}
        </AppBadge>
      </div>

      <div
        style={{
          marginTop: theme.spacing.sm,
          textAlign: "end",
          fontWeight: 700,
          color: theme.colors.primary,
        }}
      >
          {formatInteger(refundAmount, lang)} {t("common.currency")}
      </div>
    </div>
  );
}