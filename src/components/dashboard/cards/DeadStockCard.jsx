import { formatInteger } from "../../../utils/numberFormat";
import { useState }
from "react";

import { motion }
from "framer-motion";

import { card } from "../styles";
import { useTranslate } from "../../../useTranslate";
import { localizeUnknownValue } from "../../../utils/displayLabels";
export default function
DeadStockCard({
  items
}) {
  const { t, lang } = useTranslate();
const [open, setOpen] =
  useState(false);
  if (
    !items ||
    items.length === 0
  ) return null;

  return (

    <motion.div
      style={{
        ...card,

        minHeight:
          open ? 350 : "auto",

        maxHeight:
          open ? 500 : "auto",

        overflowY:
          open ? "auto" : "hidden"
      }}

      whileHover={{
        scale: 1.01
      }}
    >

      <h4
        onClick={() =>
          setOpen(!open)
        }

        style={{

          display: "flex",

          alignItems: "center",

          justifyContent:
            "space-between",

          gap: 6,

          marginBottom: 14,

          cursor: "pointer",

          position: "sticky",

          top: 0,

          background: "color-mix(in srgb, var(--aps-surface) 90%, transparent)",
          backdropFilter: "blur(6px)",

          zIndex: 10,

          paddingBottom: 10,

          borderBottom:
            "1px solid var(--aps-surface-soft)"
        }}
      >
        <span>
           {t("dashboard.deadStock")}
        </span>

        <span>
          {open ? "−" : "+"}
        </span>
      </h4>

      {open && items.map((item, i) => (

        <div
          key={i}

          style={{
            padding: "10px 0",
            borderBottom:
              "1px solid var(--aps-surface-soft)"
          }}
        >

          <div style={{
            display: "flex",
            justifyContent:
              "space-between",

            fontSize: 14
          }}>

            <strong>
              {localizeUnknownValue(item.name, t)}
            </strong>

            <span style={{
              color: "var(--aps-danger)",
              fontWeight: "600"
            }}>
              {item.days === "Never"
                ? t("dashboard.neverSold")
                : `${formatInteger(item.days, lang)} ${t("common.days")}`}
            </span>

          </div>

          <div style={{
            fontSize: 12,
            color: "var(--aps-brand-600)",
            marginTop: 4
          }}>
            {t("common.qty")}:
            {" "}
            {formatInteger(item.qty, lang)}
          </div>

        </div>

      ))}

    </motion.div>

  );

}