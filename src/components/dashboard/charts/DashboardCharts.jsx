import { formatInteger } from "../../../utils/numberFormat";
import { BarChart3 } from "lucide-react";
import {

  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import AnimatedCard from
"../cards/AnimatedCard";

import ActivityFeed from
"./ActivityFeed";
import { memo } from "react";
import { useTranslate } from "../../../useTranslate";
function DashboardCharts({

  data = {},

  activity = [],

  isMobile,

  t

}) {

  const { lang } = useTranslate();
  const locale = lang === "ar" ? "ar-EG" : "en-US";

  const salesByBranch = Array.isArray(data.salesByBranch)
    ? data.salesByBranch
    : [];

  const profitByBranch = Array.isArray(data.profitByBranch)
    ? data.profitByBranch
    : [];

  return (

    <>

        

      {/* Bottom Section */}

      <div style={{

        display: "grid",

        gridTemplateColumns:
          isMobile
            ? "1fr"
            : "2fr 1fr 1fr",

        gap: 15,

        marginTop: 15
      }}>

        {/* Branch Ranking */}

<AnimatedCard
  title={
    <div style={{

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

      {t("dashboard.branchPerformance")}

    </div>
  }
>

  {salesByBranch.length === 0 ? (

    <div style={{
      textAlign: "center",
      color: "var(--aps-text-muted)",
      padding: 20,
      display: "grid",
      justifyItems: "center",
      gap: 8,
    }}>
      <BarChart3 size={22} strokeWidth={1.7} aria-hidden="true" />
      {t("dashboard.noBranchData")}
    </div>

  ) : (

    <div style={{

      maxHeight:
        isMobile ? 260 : 320,

      overflowY: "auto",

      paddingRight: 4

    }}>

      {[...salesByBranch]

        .sort((a, b) =>
          b.total - a.total
        )

        .map((branch, index, arr) => {

          const max =
            arr[0]?.total || 1;

          const percent =
            (
              branch.total / max
            ) * 100;

          return (

            <div
              key={index}

              style={{

                marginBottom: 14,

                borderRadius: 10,

                padding: 6,

                cursor: "pointer",

                transition: "0.2s"
              }}

              onMouseEnter={e =>
                e.currentTarget.style.background =
                  "var(--aps-surface)"
              }

              onMouseLeave={e =>
                e.currentTarget.style.background =
                  "transparent"
              }
            >

              <div style={{

                display: "flex",

                justifyContent:
                  "space-between",

                marginBottom: 6,

                fontSize: 14,

                gap: 10
              }}>

                <span style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                  minWidth: 0,
                }}>
                  <span
                    aria-label={`Rank ${index + 1}`}
                    style={{
                      display: "inline-grid",
                      placeItems: "center",
                      width: 24,
                      height: 24,
                      borderRadius: 8,
                      flex: "0 0 24px",
                      background: index === 0 ? "var(--aps-brand-100)" : "var(--aps-surface-soft)",
                      color: index === 0 ? "var(--aps-brand-800)" : "var(--aps-text-secondary)",
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    {index + 1}
                  </span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{branch.name}</span>
                </span>

                <strong style={{

                  fontSize: 13,

                  whiteSpace: "nowrap",

                  color:

                    index === 0
                      ? "var(--aps-success)"
                      : "var(--aps-brand-800)"

                }}>

                  {formatInteger(branch.total, locale)}

                  {" "}{t("common.currency")}

                </strong>

              </div>

              <div style={{

                height: 8,

                background:
                  "var(--aps-bg)",

                borderRadius: 999,

                overflow: "hidden"
              }}>

                <div style={{

                  width:
                    `${Math.max(percent, 8)}%`,

                  height: "100%",

                  background:

                    index === 0
                      ? "var(--aps-success)"
                      : "var(--aps-brand-600)"

                }} />

              </div>

            </div>

          );

        })}

    </div>

  )}

</AnimatedCard>

        {/* Profitable Branches */}

        <AnimatedCard
          title={t("dashboard.profitableBranches")}
        >

          {profitByBranch.length === 0 ? (

            <div style={{
              textAlign: "center",
              color: "var(--aps-brand-600)",
              padding: 20
            }}>

               {t("common.noData")}

            </div>

          ) : (

  <div style={{

    maxHeight:
      isMobile ? 260 : 320,

    overflowY: "auto",

    paddingRight: 4

  }}>

    {profitByBranch.map(
      (branch, i) => (

      <div
        key={i}

        style={{

          display: "flex",

          justifyContent:
            "space-between",

          padding: "10px 0",

          borderBottom:
            "1px solid var(--aps-surface-soft)",

          borderRadius: 8,

          cursor: "pointer",

          transition: "0.2s"
        }}

        onMouseEnter={e =>
          e.currentTarget.style.background =
            "var(--aps-surface)"
        }

        onMouseLeave={e =>
          e.currentTarget.style.background =
            "transparent"
        }
      >

                <span>
                  {branch.name}
                </span>

                <strong style={{

                  fontSize: 13,

                  whiteSpace: "nowrap",

                  color: "var(--aps-success)"

                }}>

                  {formatInteger(branch.total, locale)}

                  {" "}{t("common.currency")}

                </strong>

              </div>

            ))}
            </div>

          )}

        </AnimatedCard>

        {/* Activity */}

        <ActivityFeed
          data={activity}
        />

      </div>

    </>

  );
}

export default memo(
  DashboardCharts
);