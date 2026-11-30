import { X } from "lucide-react";
import getChangedFields
  from "../../utils/logs/getChangedFields";

import useIsMobile
  from "../../hooks/useIsMobile";

import { useTranslate }
  from "../../useTranslate";
import { localizeUnknownValue, localizeTranslationKey, localizeSystemValue } from "../../utils/displayLabels";
const detailLabels = {
  invoiceNumber:
    "logs.invoiceNumber",

  customerName:
    "logs.customerName",

  customerPhone:
    "logs.customerPhone",

  seller:
    "logs.seller",

  paymentMethod:
    "logs.paymentMethod",

  paymentCategory:
    "logs.paymentCategory",

  overallMargin:
    "logs.overallMargin",

  totalItems:
    "logs.totalItems",

  totalQty:
    "logs.totalQty",

  totalProfit:
    "logs.totalProfit",

  totalCost:
    "logs.totalCost",

  branchName:
  "logs.branch",
  
  transferId: "logs.transferId",
  adjustmentId: "logs.adjustmentId",

  fromBranch: "logs.fromBranch",
  fromBranchName: "logs.fromBranchName",

  toBranch: "logs.toBranch",
  toBranchName: "logs.toBranchName",

  activityId: "logs.activityId",
  activityType: "logs.activityType",

  qty: "common.qty",
  reason: "logs.reason",
  adjustType: "logs.adjustType",
  name: "products.name",

costPrice: "products.costPrice",

minStock: "products.minStock",
type: "products.productType",

category: "products.category",

oilCategory: "products.oilCategory",

pricingTier: "products.pricingTier",

subCategory: "products.containerType",

sellingPrice: "products.sellingPrice",
};
export default function LogsDetailsDrawer({
  log,
  onClose
}) {

  const { t, lang } =
    useTranslate();

  const isMobile =
    useIsMobile();

  if (!log)
    return null;

  const changes =
    getChangedFields(
      log.before,
      log.after
    );

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background:
          "color-mix(in srgb, var(--aps-text) 45%, transparent)",
        zIndex: 9999,
        display: "flex",
        justifyContent:
          "flex-end"
      }}
    >
      <div
        onClick={(e) =>
          e.stopPropagation()
        }
        style={{
          width:
            isMobile
              ? "100%"
              : "700px",

          maxWidth: "100%",

          height: "100%",

          overflowY: "auto",

          background: "var(--aps-surface)",

          padding:
            isMobile
              ? "16px"
              : "24px",

          boxShadow:
            "-10px 0 30px color-mix(in srgb, var(--aps-text) 15%, transparent)"
        }}
      >

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "24px"
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize:
                isMobile
                  ? "20px"
                  : "24px"
            }}
          >
            {t("logs.auditDetails")}
          </h2>

          <button
            type="button"
            className="aps-icon-button"
            aria-label={t("common.close")}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <Card
  title={t("logs.summary")}
>

  <div
    style={{
      display: "grid",
      gridTemplateColumns:
        isMobile
          ? "1fr"
          : "1fr 1fr",
      gap: "12px"
    }}
  >

    <GridItem
      label={t("logs.action")}
      value={localizeTranslationKey(`logs.logActions.${log.action}`, log.action, t)}
    />

    <GridItem
      label={t("logs.module")}
      value={localizeTranslationKey(`logs.modules.${log.module}`, log.module, t)}
    />

    <GridItem
      label={t("logs.user")}
      value={localizeUnknownValue(log.performedByName, t)}
    />

    <GridItem
      label={t("logs.branch")}
      value={localizeUnknownValue(log.branchName, t)}
    />

    <GridItem
      label={t("logs.status")}
      value={localizeTranslationKey(`logs.${log.status}`, log.status, t)}
    />

    <GridItem
      label={t("logs.target")}
      value={localizeSystemValue(log.targetName, t)}
    />

    <GridItem
      label={t("logs.time")}
      value={formatDate(
        log.createdAt,
        lang
      )}
    />

  </div>

</Card>

        {changes.length > 0 && (

          <Card
            title={t("logs.changes")}
          >

            {changes.map(change => (

              <div
                key={change.field}
                style={{
                  padding: "14px",
                  border:
                    "1px solid var(--aps-bg)",
                  borderRadius:
                    "12px",
                  marginBottom:
                    "12px",
                  background:
                    "var(--aps-surface)"
                }}
              >
                <div
                  style={{
                    fontWeight:
                      "700",
                    marginBottom:
                      "10px",
                    wordBreak:
                      "break-word"
                  }}
                >
                  {
  detailLabels[
    change.field
  ]
    ? t(
        detailLabels[
          change.field
        ]
      )
    : change.field
}
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px"
                  }}
                >
                  <ValueBox
                    title={t(
                      "logs.before"
                    )}
                    background="var(--aps-surface)"
                    titleColor="var(--aps-danger)"
                    value={
                      change.before
                    }
                  />

                  <ValueBox
                    title={t(
                      "logs.after"
                    )}
                    background="var(--aps-surface)"
                    titleColor="var(--aps-success)"
                    value={
                      change.after
                    }
                  />

                </div>

              </div>

            ))}

          </Card>

        )}

        {log.details &&
  Object.keys(
    log.details
  ).length > 0 && (

  <Card
    title={t("logs.details")}
  >

    {log.action ===
      "CREATE_INVOICE" &&
      log.details
        ?.topItems
        ?.length > 0 && (

      <InvoiceItemsTable
        items={
          log.details.topItems
        }
      />

    )}

    <DetailList
      data={
        Object.fromEntries(
          Object.entries(
            log.details
          ).filter(
            ([key]) =>
              key !==
              "topItems"
          )
        )
      }
      isMobile={isMobile}
    />

  </Card>

)}

      </div>
    </div>
  );
}

function Card({
  title,
  children
}) {

  return (
    <div
      style={{
        marginBottom:
          "20px",

        border:
          "1px solid var(--aps-bg)",

        borderRadius:
          "16px",

        padding:
          "18px"
      }}
    >
      <div
        style={{
          fontWeight:
            "700",

          marginBottom:
            "14px",

          fontSize:
            "16px"
        }}
      >
        {title}
      </div>

      {children}
    </div>
  );
}

function GridItem({
  label,
  value
}) {

  return (
    <div
      style={{
        padding: "10px",
        border:
          "1px solid var(--aps-bg)",
        borderRadius: "10px",
        background: "var(--aps-surface)"
      }}
    >
      <div
        style={{
          color: "var(--aps-brand-600)",
          fontSize: "13px",
          marginBottom: "4px"
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontWeight: "600",
          wordBreak: "break-word"
        }}
      >
        {value || "-"}
      </div>
    </div>
  );
}

function ValueBox({
  title,
  value,
  background,
  titleColor
}) {
const { t } =
  useTranslate();
  return (
    <div
      style={{
        flex: 1,

        padding:
          "10px",

        borderRadius:
          "10px",

        background
      }}
    >
      <div
        style={{
          fontSize:
            "12px",

          color:
            titleColor,

          marginBottom:
            "6px"
        }}
      >
        {title}
      </div>

      <div
        style={{
          wordBreak:
            "break-word",

          whiteSpace:
            "pre-wrap"
        }}
      >
        {formatValue(
          value,
          t
        )}
      </div>
    </div>
  );
}
function InvoiceItemsTable({
  items = []
}) {

  const { t } =
    useTranslate();

  if (!items.length)
    return null;

  return (
    <div
      style={{
        marginBottom: "16px",
        overflowX: "auto"
      }}
    >
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse"
        }}
      >
        <thead>
          <tr>
            <th style={thStyle}>
              {t("common.name")}
            </th>

            <th style={thStyle}>
              {t("common.qty")}
            </th>

            <th style={thStyle}>
              {t("logs.total")}
            </th>

            <th style={thStyle}>
              {t("logs.cost")}
            </th>

            <th style={thStyle}>
              {t("logs.profit")}
            </th>
          </tr>
        </thead>

        <tbody>

          {items.map(
            (item, index) => (

              <tr key={index}>
                <td style={tdStyle}>
                  {item.name}
                </td>

                <td style={tdStyle}>
                  {item.qty}
                </td>

                <td style={tdStyle}>
                  {item.total}
                </td>

                <td style={tdStyle}>
                  {item.totalCost}
                </td>

                <td style={tdStyle}>
                  {item.totalProfit}
                </td>
              </tr>

            )
          )}

        </tbody>
      </table>
    </div>
  );
}

const thStyle = {
  padding: "10px",
  borderBottom:
    "1px solid var(--aps-bg)",
  textAlign: "center",
  fontWeight: "700"
};

const tdStyle = {
  padding: "10px",
  borderBottom:
    "1px solid var(--aps-surface-soft)",
  textAlign: "center"
};
function DetailList({
  data,
  isMobile
}) {

  const { t } =
    useTranslate();

  const entries = Object.entries(data).filter(
  ([key]) =>
    key !== "fromBranch" &&
    key !== "toBranch"
);

  if (!entries.length)
    return null;

  return (
    <div
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "6px"
  }}
>
      {entries.map(
        ([key, value]) => (

          <div
            key={key}
            style={{
    display: "flex",
    flexDirection:
      isMobile
        ? "column"
        : "row",

    justifyContent:
      "space-between",

    alignItems:
      isMobile
        ? "flex-start"
        : "center",

    gap: "12px",

    padding: "12px",

    border:
      "1px solid var(--aps-bg)",

    borderRadius:
      "10px",

    background:
      "var(--aps-surface)"
  }}
>
            <strong
              style={{
                minWidth:
  isMobile
    ? "auto"
    : "140px"
              }}
            >
              {
  detailLabels[key]
    ? t(detailLabels[key])
    : key
}
            </strong>

            <span
  style={{
    flex: 1,
    textAlign:
      isMobile
        ? "left"
        : "right",
    wordBreak:
      "break-word"
  }}
>
              {formatValue(
                value,
                t
              )}
            </span>

          </div>

        )
      )}
    </div>
  );
}

function formatValue(
  value,
  t
) {

  const normalized =
  String(value ?? "")
    .toLowerCase();

if (
  t &&
  normalized === "cash"
) {
  return t("common.cash");
}

if (
  t &&
  normalized === "visa"
) {
  return t("common.visa");
}

if (
  t &&
  normalized === "instapay"
) {
  return t("common.instapay");
}
  if (
    value === null ||
    value === undefined
  ) {
    return "-";
  }

  if (
    Array.isArray(value)
  ) {

    return value
      .map(item => {

        if (
          typeof item ===
          "object"
        ) {

          return Object.entries(item)
            .map(
              ([k, v]) =>
                `${k}: ${v}`
            )
            .join(" | ");

        }

        return String(item);

      })
      .join(" , ");

  }

  if (
    typeof value ===
    "object"
  ) {

    return Object.entries(value)
      .map(
        ([k, v]) =>
          `${k}: ${v}`
      )
      .join(" | ");

  }
  if (t && normalized === "transfer") {
  return t("logs.transfer");
}

if (t && normalized === "adjust") {
  return t("logs.adjust");
}
if (t && normalized === "oil") {
  return t("products.types.oil");
}

if (t && normalized === "product") {
  return t("products.types.product");
}

if (t && normalized === "oil") {
  return t("products.types.oil");
}

if (t && normalized === "product") {
  return t("products.types.product");
}

if (t && normalized === "original") {
  return t("products.types.original");
}

if (t && normalized === "container") {
  return t("products.types.container");
}
if (t && normalized === "bottle") {
  return t("products.subCategories.bottle");
}

if (t && normalized === "box") {
  return t("products.subCategories.box");
}

if (t && normalized === "sample") {
  return t("products.subCategories.sample");
}
if (t && normalized === "french") {
  return t("products.oilCategories.french");
}

if (t && normalized === "oriental") {
  return t("products.oilCategories.oriental");
}

if (t && normalized === "musk") {
  return t("products.oilCategories.musk");
}
  return String(value);

}

function formatDate(
  timestamp,
  lang = "en"
) {

  if (
    !timestamp?.seconds
  ) {
    return "-";
  }

  return new Date(
    timestamp.seconds *
      1000
  ).toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
}