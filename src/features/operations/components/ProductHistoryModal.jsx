import { formatInteger } from "../../../utils/numberFormat";
import AppModal from "../../../components/ui/AppModal";
import AppCard from "../../../components/ui/AppCard";
import AppButton from "../../../components/ui/AppButton";

import { Clock3, History, X } from "lucide-react";

import { theme } from "../../../theme";
import { useTranslate } from "../../../useTranslate";

export default function ProductHistoryModal({
  selectedProductHistory,
  setSelectedProductHistory,
  productHistory,
}) {
  const { tt, lang } = useTranslate();

  if (!selectedProductHistory) {
    return null;
  }

  const closeModal = () => {
    setSelectedProductHistory(null);
  };

  const getActionConfig = (action) => {
    const actionLabels = {
      CREATE_PRODUCT: tt("تم إنشاء المنتج", "Product Created"),
      UPDATE_PRODUCT: tt("تم تحديث المنتج", "Product Updated"),
      ARCHIVE_PRODUCT: tt("تمت أرشفة المنتج", "Product Archived"),
      RESTORE_PRODUCT: tt("تمت استعادة المنتج", "Product Restored"),
      TRANSFER_STOCK: tt("تحويل مخزون", "Stock Transfer"),
      ADJUST_STOCK: tt("تسوية مخزون", "Stock Adjustment"),
      UNDO_TRANSFER: tt("إلغاء التحويل", "Transfer Reversed"),
      UNDO_ADJUSTMENT: tt("إلغاء التسوية", "Adjustment Reversed"),
      EDIT_ACTIVITY: tt("تعديل حركة", "Activity Edited"),
    };
    const colors = {
      CREATE_PRODUCT: theme.colors.success,
      UPDATE_PRODUCT: theme.colors.warning,
      ARCHIVE_PRODUCT: theme.colors.danger,
      RESTORE_PRODUCT: theme.colors.info,
      TRANSFER_STOCK: theme.colors.primary,
      ADJUST_STOCK: theme.colors.purple,
      UNDO_TRANSFER: theme.colors.danger,
      UNDO_ADJUSTMENT: theme.colors.danger,
      EDIT_ACTIVITY: theme.colors.warning,
    };
    return {
      label: actionLabels[action] || action || tt("إجراء غير معروف", "Unknown Action"),
      color: colors[action] || theme.colors.gray,
    };
  };

  const formatValue = (value) => {
    if (value === null || value === undefined || value === "") return "-";
    if (typeof value === "object") return JSON.stringify(value);
    if (typeof value === "number") return formatInteger(value, lang);
    return String(value);
  };

  const getFieldLabel = (field) => {
    const labels = {
      name: tt("اسم المنتج", "Product Name"),
      type: tt("نوع المنتج", "Product Type"),
      category: tt("التصنيف", "Category"),
      subCategory: tt("التصنيف الفرعي", "Sub Category"),
      oilCategory: tt("فئة الزيت", "Oil Category"),
      pricingTier: tt("فئة التسعير", "Pricing Tier"),
      muskType: tt("نوع المسك", "Musk Type"),
      costPrice: tt("سعر التكلفة", "Cost Price"),
      sellingPrice: tt("سعر البيع", "Selling Price"),
      minStock: tt("الحد الأدنى للمخزون", "Minimum Stock"),
      isArchived: tt("حالة الأرشفة", "Archive Status"),
      branchId: tt("الفرع", "Branch"),
    };
    return labels[field] || field;
  };

  const getFieldValue = (field, value) => {
    if (value === null || value === undefined || value === "") return "-";

    const commonValues = {
      oil: tt("زيت", "Oil"),
      container: tt("عبوة", "Container"),
      product: tt("منتج", "Product"),
      original: tt("أوريجنال", "Original"),
      packaging: tt("تغليف", "Packaging"),
      French: tt("فرنسي", "French"),
      "Oriental-A": tt("شرقي A", "Oriental A"),
      "Oriental-B": tt("شرقي B", "Oriental B"),
      "Oriental-C": tt("شرقي C", "Oriental C"),
      Musk: tt("مسك", "Musk"),
      Original: tt("أوريجنال", "Original"),
      Cream: tt("كريم", "Cream"),
      Makhmaria: tt("مخمّرية", "Makhmaria"),
      bottle: tt("زجاجة", "Bottle"),
      box: tt("علبة", "Box"),
      sample: tt("عينة", "Sample"),
      Oriental: tt("شرقي", "Oriental"),
      tahara: tt("طهارة", "Tahara"),
      rumman: tt("رمان", "Rumman"),
      crystal: tt("كريستال", "Crystal"),
    };

    if (field === "pricingTier" || field === "muskType" || field === "category" || field === "oilCategory" || field === "subCategory" || field === "type") {
      return commonValues[value] ?? formatValue(value);
    }
    if (field === "isArchived" && typeof value === "boolean") {
      return value ? tt("مؤرشف", "Archived") : tt("نشط", "Active");
    }
    return formatValue(value);
  };
  const getChangedFields = (before = {}, after = {}) => {
    const keys = Array.from(
      new Set([
        ...Object.keys(before || {}),
        ...Object.keys(after || {}),
      ])
    );

    return keys.filter(
      (key) =>
        JSON.stringify(before?.[key]) !==
        JSON.stringify(after?.[key])
    );
  };

  const renderProductChanges = (item) => {
    if (
      item.action !== "UPDATE_PRODUCT" ||
      !item.before ||
      !item.after
    ) {
      return null;
    }

    const changedFields = getChangedFields(
      item.before,
      item.after
    );

    if (changedFields.length === 0) {
      return null;
    }

    return (
      <div
        style={{
          marginTop: theme.spacing.md,
          padding: theme.spacing.md,
          borderRadius: theme.radius.md,
          background: theme.colors.background,
          border: `1px solid ${theme.colors.border}`,
        }}
      >
        <div
          style={{
            marginBottom: theme.spacing.sm,
            fontWeight: 700,
            color: theme.colors.text,
          }}
        >
          {tt("الحقول التي تم تغييرها", "Changed Fields")}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: theme.spacing.sm,
          }}
        >
          {changedFields.map((field) => (
            <div
              key={field}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: theme.colors.textSecondary,
                }}
              >
                {getFieldLabel(field)}
              </div>

              <div
                style={{
                  fontSize: 13,
                  color: theme.colors.text,
                }}
              >
                <span
                  style={{
                    color: theme.colors.danger,
                    textDecoration: "line-through",
                  }}
                >
                  {getFieldValue(
  field,
  item.before?.[field]
)}
                </span>

                <span
                  style={{
                    margin: "0 8px",
                    color: theme.colors.muted,
                  }}
                >
                  →
                </span>

                <span
                  style={{
                    color: theme.colors.success,
                    fontWeight: 700,
                  }}
                >
                  {getFieldValue(
  field,
  item.after?.[field]
)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderTransferDetails = (item) => {
    if (item.action !== "TRANSFER_STOCK") {
      return null;
    }

    const details = item.details || {};

    return (
      <div
        style={{
          marginTop: theme.spacing.md,
          display: "flex",
          flexDirection: "column",
          gap: theme.spacing.sm,
        }}
      >
        <p
          style={{
            margin: 0,
            color: theme.colors.text,
            fontSize: 13,
          }}
        >
          <strong>{tt("الكمية:", "Qty:")}</strong>{" "}
          {formatValue(details.qty)}
        </p>

        <p
          style={{
            margin: 0,
            color: theme.colors.text,
            fontSize: 13,
          }}
        >
          <strong>{tt("من:", "From:")}</strong>{" "}
          {formatValue(details.fromBranchName)}
        </p>

        <p
          style={{
            margin: 0,
            color: theme.colors.text,
            fontSize: 13,
          }}
        >
          <strong>{tt("إلى:", "To:")}</strong>{" "}
          {formatValue(details.toBranchName)}
        </p>
      </div>
    );
  };

  const renderAdjustmentDetails = (item) => {
    if (item.action !== "ADJUST_STOCK") {
      return null;
    }

    const details = item.details || {};

    return (
      <div
        style={{
          marginTop: theme.spacing.md,
          display: "flex",
          flexDirection: "column",
          gap: theme.spacing.sm,
        }}
      >
        <p
          style={{
            margin: 0,
            color: theme.colors.text,
            fontSize: 13,
          }}
        >
          <strong>{tt("الفرع:", "Branch:")}</strong>{" "}
          {formatValue(item.branchName)}
        </p>

        <p
          style={{
            margin: 0,
            color: theme.colors.text,
            fontSize: 13,
          }}
        >
          <strong>{tt("الكمية:", "Qty:")}</strong>{" "}
          {formatValue(details.qty)}
        </p>

        <p
          style={{
            margin: 0,
            color: theme.colors.text,
            fontSize: 13,
          }}
        >
          <strong>{tt("النوع:", "Type:")}</strong>{" "}
          {details.adjustType === "increase"
            ? tt("زيادة", "Increase")
            : details.adjustType === "decrease"
            ? tt("نقص", "Decrease")
            : "-"}
        </p>

        {details.reason && (
          <p
            style={{
              margin: 0,
              color: theme.colors.text,
              fontSize: 13,
            }}
          >
            <strong>{tt("السبب:", "Reason:")}</strong>{" "}
            {details.reason}
          </p>
        )}
      </div>
    );
  };

  const renderUndoDetails = (item) => {
    if (
      item.action !== "UNDO_TRANSFER" &&
      item.action !== "UNDO_ADJUSTMENT"
    ) {
      return null;
    }

    return (
      <div
        style={{
          marginTop: theme.spacing.md,
          padding: theme.spacing.sm,
          borderRadius: theme.radius.md,
          background: theme.colors.dangerSoft,
          color: theme.colors.danger,
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        {tt("تم التراجع عن هذه العملية.", "This operation was reversed.")}
      </div>
    );
  };

  return (
    <AppModal
      open={!!selectedProductHistory}
      onClose={closeModal}
      width="500px"
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: theme.spacing.lg,
        }}
      >
        <div>
          <h3
            style={{
              margin: 0,
              fontSize: 18,
              fontWeight: 800,
              color: theme.colors.text,
            }}
          >
            {tt("سجل تاريخ المنتج", "Product History")}
          </h3>

          <div
            style={{
              marginTop: theme.spacing.xs,
              fontSize: 12,
              color: theme.colors.textSecondary,
            }}
          >
            {selectedProductHistory.name}
          </div>
          <div
            style={{
              marginTop: theme.spacing.xs,
              fontSize: 11,
              color: theme.colors.textSecondary,
            }}
          >
            {tt("يتم عرض آخر 50 حركة. للبحث عن حركات أقدم، استخدم صفحة سجل النظام الرئيسية.", "Latest 50 events are loaded. Search older entries in the main Audit Logs page.")}
          </div>
        </div>

        <AppButton
          variant="secondary"
          size="sm"
          onClick={closeModal}
          style={{
            width: 36,
            height: 36,
            minWidth: 36,
            padding: 0,
            borderRadius: theme.radius.md,
          }}
        >
          <X size={17} />
        </AppButton>
      </div>

      {/* Timeline */}
      <div
        style={{
          maxHeight: "65vh",
          overflowY: "auto",
          paddingRight: theme.spacing.xs,
        }}
      >
        {productHistory.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: theme.spacing.xxl,
              color: theme.colors.textSecondary,
            }}
          >
            {tt("لا يوجد سجل متاح", "No history available")}
          </div>
        ) : (
          productHistory.map((item, index) => {
            const actionConfig =
              getActionConfig(item.action);

            return (
              <div
                key={item.id || index}
                style={{
                  position: "relative",
                  paddingLeft: 28,
                  marginBottom:
                    index === productHistory.length - 1
                      ? 0
                      : theme.spacing.xl,
                }}
              >
                {/* Timeline Line */}
                {index !== productHistory.length - 1 && (
                  <div
                    style={{
                      position: "absolute",
                      left: 7,
                      top: 20,
                      bottom: -24,
                      width: 2,
                      background: theme.colors.border,
                    }}
                  />
                )}

                {/* Timeline Dot */}
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 6,
                    width: 16,
                    height: 16,
                    borderRadius: theme.radius.full,
                    background: actionConfig.color,
                    boxShadow: `0 0 0 4px ${actionConfig.color}20`,
                  }}
                />

                {/* History Card */}
                <AppCard
                  bordered
                  padding="md"
                  radius="md"
                  shadow="sm"
                  style={{
                    background: theme.colors.cardSoft,
                    border: `1px solid ${actionConfig.color}20`,
                  }}
                >
                  {/* Action */}
                  <p
                    style={{
                      margin: "0 0 8px",
                      fontWeight: 800,
                      color: actionConfig.color,
                    }}
                  >
                    {actionConfig.label}
                  </p>

                  {/* User */}
                  <p
                    style={{
                      margin: "0 0 5px",
                      color: theme.colors.text,
                      fontSize: 13,
                    }}
                  >
                    {" "}
                    {item.performedByName ||
                      tt("غير معروف", "Unknown")}
                  </p>

                  {/* Branch */}
                  {item.branchName && (
                    <p
                      style={{
                        margin: "0 0 5px",
                        color: theme.colors.text,
                        fontSize: 13,
                      }}
                    >
                      {item.branchName}
                    </p>
                  )}

                  {/* Target */}
                  {item.targetName && (
                    <p
                      style={{
                        margin: "0 0 5px",
                        color: theme.colors.text,
                        fontSize: 13,
                      }}
                    >
                      {item.targetName}
                    </p>
                  )}

                  {/* Product Create */}
                  {item.action === "CREATE_PRODUCT" &&
                    item.after && (
                      <div
                        style={{
                          marginTop: theme.spacing.md,
                          display: "flex",
                          flexDirection: "column",
                          gap: theme.spacing.sm,
                        }}
                      >
                        <p
                          style={{
                            margin: 0,
                            fontSize: 13,
                            color: theme.colors.text,
                          }}
                        >
                          <strong>{tt("النوع:", "Type:")}</strong>{" "}
                          {formatValue(
                            item.after.type
                          )}
                        </p>

                        <p
                          style={{
                            margin: 0,
                            fontSize: 13,
                            color: theme.colors.text,
                          }}
                        >
                          <strong>{tt("الاسم:", "Name:")}</strong>{" "}
                          {formatValue(
                            item.after.name
                          )}
                        </p>
                      </div>
                    )}

                  {/* Product Changes */}
                  {renderProductChanges(item)}

                  {/* Transfer */}
                  {renderTransferDetails(item)}

                  {/* Adjustment */}
                  {renderAdjustmentDetails(item)}

                  {/* Undo */}
                  {renderUndoDetails(item)}

                  {/* Time */}
                  <p
                    style={{
                      margin: theme.spacing.md + " 0 0",
                      fontSize: 12,
                      color: theme.colors.textSecondary,
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Clock3 size={13} />
                    {item.createdAt?.toDate
                      ? item.createdAt
                          .toDate()
                          .toLocaleString(lang === "ar" ? "ar-EG" : "en-US")
                      : item.createdAt
                      ? new Date(
                          item.createdAt
                        ).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")
                      : "-"}
                    </span>
                  </p>
                </AppCard>
              </div>
            );
          })
        )}
      </div>
    </AppModal>
  );
}