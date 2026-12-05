import { formatInteger } from "../../../utils/numberFormat";
import { motion } from "framer-motion";
import { card } from "../styles";
import { useTranslate } from "../../../useTranslate";
import { localizeUnknownValue } from "../../../utils/displayLabels";
function TopOilsCard({ oils }) {
  const { t, lang } = useTranslate();
  if (!oils || oils.length === 0) return null;

  const totalML = oils.reduce(
    (sum, o) => sum + o.total,
    0
  );

  return (
    <motion.div style={card} whileHover={{ scale: 1.02 }}>
      <h4 style={{
        display: "flex",
        alignItems: "center",
        gap: 6
      }}>
         {t("dashboard.mostConsumedOils")}
      </h4>

      {oils.map((oil, i) => {

        const percent =
          totalML > 0
            ? (oil.total / totalML) * 100
            : 0;

        return (
          <div key={i} style={{ marginBottom: 10 }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 14
            }}>
              <span>{localizeUnknownValue(oil.name, t)}</span>

              <strong>
                {formatInteger(oil.total, lang)} {t("common.ml")}
              </strong>
            </div>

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
                background: "var(--aps-brand-500)"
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
export default TopOilsCard;