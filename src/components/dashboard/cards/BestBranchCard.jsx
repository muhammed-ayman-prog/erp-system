import { formatInteger } from "../../../utils/numberFormat";
import { motion } from "framer-motion";
import { card } from "../styles";
import { useTranslate } from "../../../useTranslate";
function BestBranchCard({
  branch,
  percent = 0
}) {
  const { t, lang } = useTranslate();

  if (!branch) return null;

  return (

    <motion.div
      style={{
        ...card,
        border:
          "2px solid var(--aps-success)"
      }}

      whileHover={{
        scale: 1.03
      }}
    >

      <div style={{
        marginBottom: 10,
        fontSize: 13,
        color: "var(--aps-brand-600)"
      }}>
         {t("dashboard.bestBranch")}
      </div>

      <div style={{
        fontSize: 18,
        lineHeight: 1.3,
        fontWeight: "bold"
      }}>
        {branch.name}
      </div>

      <div style={{
        marginTop: 5,
        fontSize: 14
      }}>
        {formatInteger(branch.total || 0, lang)} {t("common.currency")}
      </div>

      {/* Progress Bar */}

      <div style={{
        height: 8,
        background: "var(--aps-bg)",
        borderRadius: 10,
        marginTop: 12,
        overflow: "hidden"
      }}>

        <div style={{
          width:
            `${percent || 0}%`,

          height: "100%",

          background:
            "var(--aps-success)",

          transition: "0.4s"
        }} />

      </div>

      <div style={{
        marginTop: 6,
        fontSize: 12,
        color: "var(--aps-brand-600)"
      }}>

        {formatInteger(percent || 0, lang)}%

        {" "}
        {t("dashboard.ofTotalSales")}

      </div>

    </motion.div>

  );
}

export default BestBranchCard;