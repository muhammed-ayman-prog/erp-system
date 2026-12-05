import { formatInteger } from "../../../utils/numberFormat";
import { motion } from "framer-motion";
import { card } from "../styles";
import { useTranslate } from "../../../useTranslate";
import { localizeUnknownValue } from "../../../utils/displayLabels";
function TopProductsCard({ products }) {
  const { t, lang } = useTranslate();
  if (!products || products.length === 0) return null;
  const totalUnits = products.reduce((sum, p) => sum + p.total, 0);
  return (
    <motion.div style={card} whileHover={{ scale: 1.02 }}>
      <h4 style={{ display: "flex", alignItems: "center", gap: 6 }}>
   {t("dashboard.topSellingProducts")}
</h4>

      {products.map((p, i) => {
        const percent =
          totalUnits > 0
            ? Math.min((p.total / totalUnits) * 100, 100)
            : 0;

        return (
          <div key={i} style={{ marginBottom: 10 }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 14
            }}>
              <span>{localizeUnknownValue(p.name, t)}</span>
              <strong>{formatInteger(p.total, lang)} {t("dashboard.unitsSold")}</strong>
            </div>

            {/* Progress */}
            <div style={{
              height: 6,
              background: "var(--aps-bg)",
              borderRadius: 10,
              marginTop: 4,
              overflow: "hidden"
            }}>
              <div style={{
                width: `${percent}%`,
                height: "100%",
                background: "var(--aps-brand-600)"
              }} />
            </div>

            <div style={{
              fontSize: 11,
              color: "var(--aps-brand-600)",
              marginTop: 2
            }}>
              {formatInteger(percent, lang)}%
            </div>
          </div>
        );
      })}
    </motion.div>
  );
}
export default TopProductsCard;