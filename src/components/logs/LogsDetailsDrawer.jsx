import { formatInteger } from "../../utils/numberFormat";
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

function getAuditFieldLabel(key, t) {
  const candidates = [
    detailLabels[key],
    `logs.detailFields.${key}`,
  ].filter(Boolean);

  for (const translationKey of candidates) {
    const translated = t(translationKey);
    if (
      translated &&
      translated !== translationKey &&
      translated !== "نص غير مترجم" &&
      translated !== "Untranslated text"
    ) {
      return translated;
    }
  }

  return String(key || "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (letter) => letter.toUpperCase());
}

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
                  {getAuditFieldLabel(change.field, t)}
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
                    value={change.before}
                    lang={lang}
                  />

                  <ValueBox
                    title={t(
                      "logs.after"
                    )}
                    background="var(--aps-surface)"
                    titleColor="var(--aps-success)"
                    value={change.after}
                    lang={lang}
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
      lang={lang}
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
  titleColor,
  lang = "en",
}) {
  const { t } = useTranslate();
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
        {formatValue(value, t, lang)}
      </div>
    </div>
  );
}
function InvoiceItemsTable({
  items = []
}) {

  const { t, lang } =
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
                  {formatInteger(item.qty, lang)}
                </td>

                <td style={tdStyle}>
                  {formatInteger(item.total, lang)}
                </td>

                <td style={tdStyle}>
                  {formatInteger(item.totalCost, lang)}
                </td>

                <td style={tdStyle}>
                  {formatInteger(item.totalProfit, lang)}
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
  isMobile,
  lang = "en",
}) {

  const { t } =
    useTranslate();

  const entries = Object.entries(data).filter(
  ([key]) =>
    key !== "fromBranch" &&
    key !== "toBranch" &&
    key !== "branchId" &&
    key !== "branchName"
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
              {getAuditFieldLabel(key, t)}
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
              {formatValue(value, t, lang, key)}
            </span>

          </div>

        )
      )}
    </div>
  );
}

function getAuditValueLabel(value, t) {
  if (typeof value !== "string") return value;

  const normalized = value.trim().toLowerCase();
  if (!normalized) return value;

  const directKeys = {
    cash: "common.cash",
    visa: "common.visa",
    instapay: "common.instapay",
    transfer: "logs.transfer",
    adjust: "logs.adjust",
    oil: "products.types.oil",
    product: "products.types.product",
    original: "products.types.original",
    container: "products.types.container",
    bottle: "products.subCategories.bottle",
    box: "products.subCategories.box",
    sample: "products.subCategories.sample",
    french: "products.oilCategories.french",
    oriental: "products.oilCategories.oriental",
    musk: "products.oilCategories.musk",
  };

  const candidates = [
    directKeys[normalized],
    `logs.detailValues.${normalized}`,
    `logs.${normalized}`,
    `common.${normalized}`,
    `roles.${normalized}`,
  ].filter(Boolean);

  for (const translationKey of candidates) {
    const translated = t(translationKey);
    if (
      translated &&
      translated !== translationKey &&
      translated !== "نص غير مترجم" &&
      translated !== "Untranslated text"
    ) {
      return translated;
    }
  }

  return value;
}

function formatValue(value, t, lang = "en", fieldKey = "") {
  if (value === null || value === undefined) return "-";

  if (typeof value === "number" && Number.isFinite(value)) {
    const isIdentifier = /(^id$|id$|code$|phone|mobile|barcode|sku|serial|invoice(?:number|no|code)$|account(?:number|no|code)$|date|time|year|month|zip|postal)/i.test(String(fieldKey));
    return isIdentifier ? String(value) : formatInteger(value, lang);
  }

  if (typeof value === "boolean") {
    const translated = t(value ? "common.yes" : "common.no");
    return translated === "نص غير مترجم" ? String(value) : translated;
  }

  if (Array.isArray(value)) {
    if (fieldKey === "updatedFields") {
      return value
        .map((field) => getAuditFieldLabel(String(field), t))
        .join("، ");
    }

    return value
      .map((item) => {
        if (item && typeof item === "object") {
          return Object.entries(item)
            .map(([key, nestedValue]) => (
              `${getAuditFieldLabel(key, t)}: ${formatValue(nestedValue, t, lang, key)}`
            ))
            .join(" | ");
        }

        return String(getAuditValueLabel(item, t));
      })
      .join("، ");
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, nestedValue]) => (
        `${getAuditFieldLabel(key, t)}: ${formatValue(nestedValue, t, lang, key)}`
      ))
      .join(" | ");
  }

  return getAuditValueLabel(value, t);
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