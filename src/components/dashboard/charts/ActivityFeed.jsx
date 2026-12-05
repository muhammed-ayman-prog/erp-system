import { formatInteger } from "../../../utils/numberFormat";
import { motion } from "framer-motion";
import { card } from "../styles";
import { memo } from "react";
import { useTranslate } from "../../../useTranslate";
import { localizeUnknownValue } from "../../../utils/displayLabels";
function ActivityFeed({ data }) {
  const { t, lang } = useTranslate();
  return (
    <motion.div style={{
  ...card,
  minHeight: 350,
  maxHeight: 500,
  overflowY: "auto"
}}>
      <h4 style={{

  marginBottom: 14,

  position: "sticky",

  top: 0,

  background:
    "color-mix(in srgb, var(--aps-surface) 90%, transparent)",

  backdropFilter:
    "blur(6px)",

  zIndex: 10,

  paddingBottom: 10,

  borderBottom:
    "1px solid var(--aps-surface-soft)"
}}>
  {t("dashboard.recentActivity")}
</h4>
      {data.length === 0 && (

        <div style={{

          textAlign: "center",

          color: "var(--aps-text-muted)",

          padding: "30px 0",

          fontSize: 14

        }}>

           {t("dashboard.noActivity")}

        </div>

      )}
      {data.map((item, i) => {
        const time = item.date?.seconds
          ? new Date(item.date.seconds * 1000).toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", {
  hour: "2-digit",
  minute: "2-digit"
})
          : "";

        return (
          <div key={i} 
          style={{

            display: "flex",

            justifyContent:
              "space-between",

            alignItems:
              "flex-start",

            gap: 10,

            padding: "10px 6px",

            borderBottom:
              "1px solid var(--aps-surface-soft)",

            fontSize: 14,

            borderRadius: 8,

            cursor: "pointer",

            transition: "0.2s"
          }}
        onMouseEnter={e => e.currentTarget.style.background = "var(--aps-surface-soft)"}
        onMouseLeave={e => e.currentTarget.style.background = "transparent"}
        >
            <div>
              <span style={{
  display: "flex",
  alignItems: "center",
  gap: 5
}}>

  <span
    className={`aps-activity-dot aps-activity-dot-${item.type === "sale" ? "sale" : item.type === "partialReturn" ? "partial-return" : item.type === "return" ? "return" : "other"}`}
    aria-hidden="true"
  />

  {

    item.type === "sale"

      ? t("activity.sale")

      : item.type ===
        "partialReturn"

      ? t("activity.partialReturn")

      : item.type ===
        "return"

      ? t("activity.return")

      : item.type === "invoiceCancelled"
        ? t("activity.invoiceCancelled")

      : ""

  }

</span> <div style={{

  fontSize: 12,

  color: "var(--aps-brand-600)",

  marginTop: 2

}}>

  {localizeUnknownValue(item.branch, t)}

</div>
              <div style={{ fontSize: 11, color: "var(--aps-text-secondary)" }}>{time}</div>
            </div>

            <strong style={{

              whiteSpace: "nowrap",

              fontWeight: "700",

              fontSize: 13,

              color:

                item.type === "sale"

                  ? "var(--aps-success)"

                  : item.type ===
                    "partialReturn"

                  ? "var(--aps-brand-500)"

                  : "var(--aps-danger)"

            }}>

              {Number(item.amount || 0) < 0 ? "-" : ""}{formatInteger(Math.abs(Number(item.amount || 0)), lang)}

              {" "}{t("common.currency")}

            </strong>
          </div>
        );
      })}
    </motion.div>
  );
}
export default memo(
  ActivityFeed
);