import { theme } from "../../theme";
import { useTranslate } from "../../useTranslate";
import { formatInteger } from "../../utils/numberFormat";
import AppCard from "./AppCard";
import AppSkeleton from "./AppSkeleton";

export default function AppTable({
  columns = [],
  rows = [],

  loading = false,

  hover = true,
  striped = false,
  compact = false,

  stickyHeader = false,

  emptyText = "No Data",

  emptyComponent = null,

  keyField = "id",

  renderCell,

  onRowClick,
}) {
  const { lang } = useTranslate();
  const padding = compact ? "10px 14px" : "16px 18px";

  if (loading) {
    return (
      <AppCard padding="md">
        <AppSkeleton variant="table" rows={5} />
      </AppCard>
    );
  }

  return (
    <AppCard
      padding={0}
      className="aps-table-scroll"
      style={{
        overflowX: "auto",
        maxWidth: "100%",
      }}
    >
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          minWidth: "700px",
        }}
      >
        <thead>
          <tr
            style={{
              background: theme.colors.cardSoft,
            }}
          >
            {columns.map((col) => (
            <th
  key={col.key}
  onClick={col.onClick ?? undefined}
  onMouseEnter={(e) => {
    if (col.onClick) {
      e.currentTarget.style.background =
        theme.colors.primarySoft;
    }
  }}
  onMouseLeave={(e) => {
    if (col.onClick) {
      e.currentTarget.style.background =
        theme.colors.cardSoft;
    }
  }}
  style={{
    padding,
    width: col.width,
    textAlign: col.align || "start",

    position: stickyHeader
      ? "sticky"
      : "static",

    top: 0,
    zIndex: 1,

    background: theme.colors.cardSoft,

    fontSize: "13px",
    fontWeight: "700",

    color: theme.colors.textSecondary,

    borderBottom: `1px solid ${theme.colors.border}`,

    cursor: col.onClick
      ? "pointer"
      : "default",

    userSelect: "none",

    transition: theme.transition.normal,
  }}
>
  {col.title}
</th>
            ))}
          </tr>
        </thead>

        <tbody>

          {rows.length === 0 ? (

            <tr>

              <td
                colSpan={columns.length}
                style={{
                  padding: "40px",
                }}
              >
                {emptyComponent || (
                  <div
                    style={{
                      textAlign: "center",
                      color:
                        theme.colors.textSecondary,
                    }}
                  >
                    {emptyText}
                  </div>
                )}
              </td>

            </tr>

          ) : (

            rows.map((row, index) => (

              <tr
                key={
                  row[keyField] ??
                  index
                }

                onClick={() =>
                  onRowClick?.(row)
                }

                style={{
                  cursor:
                    onRowClick
                      ? "pointer"
                      : "default",

                  background:
                    striped &&
                    index % 2
                      ? theme.colors.cardSoft
                      : "transparent",

                  transition:
                    theme.transition.normal,
                }}

                onMouseEnter={(e) => {

                  if (!hover) return;

                  e.currentTarget.style.background =
                    theme.colors.primarySoft;

                }}

                onMouseLeave={(e) => {

                  if (!hover) return;

                  e.currentTarget.style.background =
                    striped &&
                    index % 2
                      ? theme.colors.cardSoft
                      : "transparent";

                }}
              >

                {columns.map((col) => (

                  <td
                    key={col.key}

                    style={{
                      padding,

                      verticalAlign: "top",

                      textAlign:
                        col.align || "start",

                      borderBottom:
                        `1px solid ${theme.colors.border}`,
                    }}
                  >
                    {(() => {
                      const cellValue = renderCell
                        ? renderCell(row, col)
                        : row[col.key];
                      const identifierColumn = /(?:^|_)(?:id|code|sku|barcode|phone|mobile|serial|reference|invoice)(?:$|_)/i.test(String(col.key || "")) ||
                        /(?:id|code|sku|barcode|phone|mobile|serial|reference|invoice)/i.test(String(col.key || ""));
                      const numericValue = typeof cellValue === "number"
                        ? cellValue
                        : typeof cellValue === "string" && cellValue.trim() && /^-?\d+(?:\.\d+)?$/.test(cellValue.trim())
                          ? Number(cellValue)
                          : null;
                      return !identifierColumn && numericValue !== null && Number.isFinite(numericValue)
                        ? formatInteger(numericValue, lang)
                        : cellValue;
                    })()}
                  </td>

                ))}

              </tr>

            ))

          )}

        </tbody>

      </table>

    </AppCard>
  );
}