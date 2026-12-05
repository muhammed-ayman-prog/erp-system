import { formatInteger } from "../../../utils/numberFormat";
import { useState }
from "react";

import { motion }
from "framer-motion";

import { card } from "../styles";
import { useTranslate } from "../../../useTranslate";
import { localizeUnknownValue } from "../../../utils/displayLabels";
export default function
FastMovingCard({
  items
}) {
const { t, lang } = useTranslate();
const [open, setOpen] =
  useState(false);
  if (
  !items ||
  items.length === 0
) {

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
           {t("dashboard.fastMoving")}
        </span>

        <span>
          {open ? "−" : "+"}
        </span>
      </h4>

      <div style={{
        marginTop: 20,
        color: "var(--aps-brand-600)",
        textAlign: "center"
      }}>
        {t("dashboard.noSales")}
      </div>

    </motion.div>

  );

}

  const maxQty =
    items[0]?.qty || 1;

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
           {t("dashboard.fastMoving")}
        </span>

        <span>
          {open ? "−" : "+"}
        </span>
      </h4>

      {open && items.map((item, i) => {

        const percent =
          (
            item.qty
            / maxQty
          ) * 100;

        return (

          <div
            key={i}

            style={{
              marginBottom: 12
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
                fontWeight: "600"
              }}>
                {formatInteger(item.qty, lang)} {t("dashboard.orders")}
              </span>

            </div>

            <div style={{
              height: 6,
              background:
                "var(--aps-bg)",

              borderRadius: 10,

              marginTop: 5,

              overflow: "hidden"
            }}>

              <div style={{
                width:
                  `${percent}%`,

                height: "100%",

                background:
                  "var(--aps-success)"
              }} />

            </div>

          </div>

        );

      })}

    </motion.div>

  );

}   