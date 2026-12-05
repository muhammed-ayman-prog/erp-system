import { formatInteger } from "../../utils/numberFormat";
import {
  ClipboardList,
  PackageX,
  Plus,
  Recycle,
  Trash2,
  X,
  ChevronRight,
  ArrowRight,
  Pencil,
} from "lucide-react";
import { PERMISSIONS } from "../../constants/permissions";
import { hasPermission } from "../../utils/permissions";
import { updateWasteTransaction } from "./services/wasteService";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { theme } from "../../theme";
import { useTranslate } from "../../useTranslate";
import { localizeNotificationMessage } from "../../utils/notificationLocalization";

import useWaste from "./hooks/useWaste";

import AppButton from "../../components/ui/AppButton";
import AppCard from "../../components/ui/AppCard";
import AppEmptyState from "../../components/ui/AppEmptyState";
import AppFormField from "../../components/ui/AppFormField";
import AppInput from "../../components/ui/AppInput";
import AppPageHeader from "../../components/ui/AppPageHeader";
import AppSection from "../../components/ui/AppSection";
import AppSelect from "../../components/ui/AppSelect";
import AppStatCard from "../../components/ui/AppStatCard";
import AppStatsGrid from "../../components/ui/AppStatsGrid";
import AppTextarea from "../../components/ui/AppTextarea";
import AppBadge from "../../components/ui/AppBadge";
import AppDrawer from "../../components/ui/AppDrawer";
import AppFilterBar from "../../components/ui/AppFilterBar";
import { getBranchesForUser } from "../../constants/branches";
import { getCustomProductCategories } from "../../utils/productCategories";
import { getRecordBusinessDate, businessDateKeyToUtcDate } from "../../utils/businessDay";
export default function Waste() {
  const { t, tt, lang } = useTranslate();
  const navigate = useNavigate();

  const {
    products,
    user,
    historyBranchToUse,
    branchSelectionRequired,
    selectedWasteBranch,
    setSelectedWasteBranch,
    items,
    wasteList,
    stats,
    businessDate,
    setBusinessDate,
    showMessage,
    updateItem,

    addRow,
    removeRow,
    handleWaste,

    getProductsForCategory,
    getProductStock,

    WASTE_TYPES,
    WASTE_PRODUCT_CATEGORIES,

    isSubmitting,
    showToast,
    toastText,
  } = useWaste();
const canCreateWaste = hasPermission(
  user,
  PERMISSIONS.WASTE_CREATE
);

const canEditWaste = hasPermission(
  user,
  PERMISSIONS.WASTE_EDIT
);
  // ==================================================
  // Helpers
  // ==================================================

  const getProductName = useCallback((productId) => {
    const product = products.find(
      (item) => item.id === productId
    );

    return product?.name || productId || "—";
  }, [products]);

  const getWasteTypeLabel = useCallback((type) => {
    if (!type) return "—";

    return t(`waste.types.${type}`);
  }, [t]);

  const [selectedOperation, setSelectedOperation] = useState(null);
  const [isEditingOperation, setIsEditingOperation] = useState(false);
const [editItems, setEditItems] = useState([]);
const [editBusinessDate, setEditBusinessDate] = useState("");
const [isUpdatingWaste, setIsUpdatingWaste] = useState(false);
const [editError, setEditError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
const [fromDate, setFromDate] = useState("");
const [toDate, setToDate] = useState("");
const [branchFilter, setBranchFilter] = useState("all");
const [typeFilter, setTypeFilter] = useState("all");

const [authorizedBranches, setAuthorizedBranches] = useState([]);

const branchIdsKey = Array.isArray(user?.branchIds)
  ? user.branchIds.join("|")
  : "";

useEffect(() => {
  let active = true;

  const loadBranches = async () => {
    if (!user?.uid) {
      setAuthorizedBranches([]);
      return;
    }

    try {
      const branches = await getBranchesForUser(user);

      if (active) {
        setAuthorizedBranches(
          Array.isArray(branches) ? branches : []
        );
      }
    } catch (error) {
      console.error("Failed to load waste branches:", error);
    }
  };

  loadBranches();

  return () => {
    active = false;
  };
}, [user, branchIdsKey]);

  const getDateValue = useCallback((createdAt) => {
    if (!createdAt) return null;

    if (createdAt?.seconds) {
      return new Date(
        createdAt.seconds * 1000
      );
    }

    if (createdAt instanceof Date) {
      return createdAt;
    }

    const parsed = new Date(createdAt);

    return Number.isNaN(parsed.getTime())
      ? null
      : parsed;
  }, []);

  const formatOperationDate = (operation) => {
    const businessDate = getRecordBusinessDate(operation, ["createdAt"]);
    const date = businessDateKeyToUtcDate(businessDate);
    if (!date) return "—";

    const dateLabel = new Intl.DateTimeFormat(
      lang === "ar" ? "ar-EG" : "en-US",
      { dateStyle: "medium", timeZone: "UTC" }
    ).format(date);
    const createdAt = getDateValue(operation?.createdAt);
    const timeLabel = createdAt
      ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Africa/Cairo",
        }).format(createdAt)
      : "";

    return timeLabel ? `${dateLabel} · ${timeLabel}` : dateLabel;
  };

  const getOperationKey = useCallback(
    (waste) => waste.wasteOperationId || `legacy-${waste.id}`,
    []
  );

  const wasteOperations = useMemo(() => {
    const groups = new Map();

    wasteList.forEach((waste) => {
      const key = getOperationKey(waste);
      const existing = groups.get(key);

      if (existing) {
        existing.items.push(waste);
        existing.totalQuantity += Number(waste.quantity) || 0;
        return;
      }

      groups.set(key, {
        id: key,
        wasteOperationId: waste.wasteOperationId || null,
        createdAt: waste.createdAt,
        businessDate: waste.businessDate || null,
        userId: waste.userId,
        branchId: waste.branchId,
        items: [waste],
        totalQuantity: Number(waste.quantity) || 0,
      });
    });

    return Array.from(groups.values()).sort((a, b) => {
      const dateA = getDateValue(a.createdAt)?.getTime() || 0;
      const dateB = getDateValue(b.createdAt)?.getTime() || 0;
      return dateB - dateA;
    });
  }, [wasteList, getOperationKey, getDateValue]);
  const getOperationDateKey = useCallback((operation) => {
  const firstItemWithDate = operation.items?.find((item) => item.businessDate);
  return getRecordBusinessDate({
    ...operation,
    businessDate: operation.businessDate || firstItemWithDate?.businessDate,
  }, ["createdAt"]);
}, []);
const openOperationDetails = (operation) => {
  setSelectedOperation(operation);
  setIsEditingOperation(false);
  setEditError("");
};

const closeOperationDetails = () => {
  if (isUpdatingWaste) return;

  setSelectedOperation(null);
  setIsEditingOperation(false);
  setEditItems([]);
  setEditError("");
};

const startEditingOperation = (operation) => {
  setEditItems(
    operation.items.map((item) => ({
      id: item.id,
      productId: item.productId || "",
      quantity: String(item.quantity || ""),
      wasteType: item.wasteType || "",
      note: item.note || "",
    }))
  );

  setEditBusinessDate(
    getOperationDateKey(operation)
  );

  setEditError("");
  setIsEditingOperation(true);
};

const updateEditItem = (index, field, value) => {
  setEditItems((current) =>
    current.map((item, itemIndex) =>
      itemIndex === index
        ? { ...item, [field]: value }
        : item
    )
  );
};

const addEditItem = () => {
  setEditItems((current) => [
    ...current,
    {
      id: null,
      productId: "",
      quantity: "",
      wasteType: "",
      note: "",
    },
  ]);
};

const removeEditItem = (index) => {
  setEditItems((current) => {
    if (current.length <= 1) return current;

    return current.filter(
      (_, itemIndex) => itemIndex !== index
    );
  });
};

const cancelEditingOperation = () => {
  setIsEditingOperation(false);
  setEditItems([]);
  setEditError("");
};

const handleSaveWasteEdit = async () => {
  if (!selectedOperation || isUpdatingWaste) return;

  if (!editBusinessDate) {
    setEditError(
      lang === "ar"
        ? "اختر تاريخ الهدر"
        : "Select waste date"
    );
    return;
  }

  if (
    !editItems.length ||
    editItems.some(
      (item) =>
        !item.productId ||
        !Number.isFinite(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        !item.wasteType ||
        (
          item.wasteType === WASTE_TYPES.OTHER &&
          !String(item.note || "").trim()
        )
    )
  ) {
    setEditError(
      lang === "ar"
        ? "راجع المنتجات والكميات وأنواع الهدر والملاحظات المطلوبة"
        : "Please check products, quantities, waste types and required notes"
    );
    return;
  }

  setIsUpdatingWaste(true);
  setEditError("");

  try {
    const payload = {
      ...(selectedOperation.wasteOperationId
        ? {
            wasteOperationId:
              selectedOperation.wasteOperationId,
          }
        : {
            legacyWasteId:
              selectedOperation.items[0]?.id,
          }),

      businessDate: editBusinessDate,

      items: editItems.map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        productId: item.productId,
        quantity: Number(item.quantity),
        wasteType: item.wasteType,
        note: item.note || "",
      })),
    };

    await updateWasteTransaction(payload);

    closeOperationDetails();

    showMessage(
      lang === "ar"
        ? "تم تعديل عملية الهدر بنجاح"
        : "Waste operation updated successfully"
    );
  } catch (error) {
    console.error("Waste update failed:", error);

    setEditError(
      error?.message ||
        (
          lang === "ar"
            ? "تعذر تعديل عملية الهدر"
            : "Failed to update waste operation"
        )
    );
  } finally {
    setIsUpdatingWaste(false);
  }
};

const filteredWasteOperations = useMemo(() => {
  const search = searchQuery.trim().toLowerCase();

  return wasteOperations.filter((operation) => {
    const operationDate = getOperationDateKey(operation);

    // Date filter
    if (fromDate && (!operationDate || operationDate < fromDate)) {
      return false;
    }

    if (toDate && (!operationDate || operationDate > toDate)) {
      return false;
    }

    // Branch filter
    if (
      branchFilter !== "all" &&
      operation.branchId !== branchFilter
    ) {
      return false;
    }

    // Waste type filter
    if (
      typeFilter !== "all" &&
      !operation.items.some(
        (item) => item.wasteType === typeFilter
      )
    ) {
      return false;
    }

    // Search by product name, ID, notes or waste type
    if (search) {
      const matchesSearch = operation.items.some((item) => {
        const searchableText = [
          getProductName(item.productId),
          item.productId,
          item.note,
          getWasteTypeLabel(item.wasteType),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(search);
      });

      if (!matchesSearch) return false;
    }

    return true;
  });
}, [
  wasteOperations,
  searchQuery,
  fromDate,
  toDate,
  branchFilter,
  typeFilter,
  getOperationDateKey,
  getProductName,
  getWasteTypeLabel,
]);
const visibleBranches = authorizedBranches.filter((branch) => {
  if (
    historyBranchToUse === "all" ||
    historyBranchToUse === "__all_assigned__"
  ) {
    return true;
  }

  return branch.id === historyBranchToUse;
});

const resetWasteFilters = () => {
  setSearchQuery("");
  setFromDate("");
  setToDate("");
  setBranchFilter("all");
  setTypeFilter("all");
};
useEffect(() => {
  setBranchFilter("all");
  setSelectedOperation(null);
}, [historyBranchToUse, branchIdsKey]);


  // ==================================================
  // Category Options
  // ==================================================

  const customWasteCategories = getCustomProductCategories(
    products,
    lang === "ar" ? "ar" : "en"
  );

  const categoryOptions = [
    {
      value: WASTE_PRODUCT_CATEGORIES.FRENCH,
      label: t("products.french"),
    },
    {
      value: WASTE_PRODUCT_CATEGORIES.ORIENTAL,
      label: t("products.oriental"),
    },
    {
      value: WASTE_PRODUCT_CATEGORIES.MUSK,
      label: t("products.musk"),
    },
    {
      value: WASTE_PRODUCT_CATEGORIES.BODY,
      label: t("products.body"),
    },
    {
      value: WASTE_PRODUCT_CATEGORIES.ORIGINAL,
      label: t("products.original"),
    },
    {
      value: WASTE_PRODUCT_CATEGORIES.CONTAINER,
      label: t("products.container"),
    },
    ...customWasteCategories.map((category) => ({
      value: `custom:${category.key}`,
      label: category.name,
      isCustom: true,
    })),
  ];

  // ==================================================
  // Shared Styles
  // ==================================================

  const responsiveGridStyle = {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: theme.spacing.md,
  };

  const itemCardStyle = {
    position: "relative",
    padding: theme.spacing.lg,
    border: `1px solid ${theme.colors.border}`,
    borderRadius: theme.radius.lg,
    background: theme.colors.cardSoft,
  };

  // ==================================================
  // Render
  // ==================================================

  return (
    <div
      className="waste-page"
      style={{
        minHeight: "100vh",
        padding: theme.spacing.xl,
        background: theme.colors.background,
        color: theme.colors.text,
        boxSizing: "border-box",
      }}
    >
      {/* ==================================================
          PAGE HEADER
      ================================================== */}

      {/* PAGE HEADER */}
<div
  style={{
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
    direction: "ltr",
    width: "100%",
    marginBottom: theme.spacing.xl
  }}
>
  {/* Back To Sales - Left */}
  <div
    className="no-print"
    style={{
      flexShrink: 0
    }}
  >
    <AppButton
      variant="secondary"
      leftIcon={<ArrowRight size={16} />}
      onClick={() => navigate("/sales")}
    >
      {tt("رجوع للمبيعات", "Back to sales")}
    </AppButton>
  </div>

  {/* Waste Title - Right */}
  <div
    style={{
      flex: 1,
      minWidth: 200,
      direction: lang === "ar" ? "rtl" : "ltr"
    }}
  >
    <AppPageHeader
      title={t("waste.title")}
      subtitle={t("waste.subtitle")}
      icon={
        <Recycle
          size={28}
          color={theme.colors.primary}
        />
      }
    />
  </div>
</div>

      {/* ==================================================
          STATS
      ================================================== */}

      <AppStatsGrid>
        <AppStatCard
          title={t("waste.totalOperations")}
          value={stats.totalOperations}
          subtitle={t("waste.history")}
          icon={<ClipboardList size={26} />}
          color="primary"
        />

        <AppStatCard
          title={t("waste.totalQuantity")}
          value={stats.totalQuantity}
          subtitle={t(
            "waste.totalWastedQuantity"
          )}
          icon={<PackageX size={26} />}
          color="warning"
        />

        <AppStatCard
          title={t("waste.topWasteType")}
          value={
            stats.topWasteType
              ? t(
                  `waste.types.${stats.topWasteType}`
                )
              : "—"
          }
          subtitle={
            stats.topWasteType
              ? `${formatInteger(stats.topWasteTypeCount, lang)} ${t(
                  "waste.operations"
                )}`
              : t("waste.noWaste")
          }
          icon={<Recycle size={26} />}
          color="danger"
        />
      </AppStatsGrid>

      {/* ==================================================
          ADD WASTE
      ================================================== */}
      {canCreateWaste && (
      <AppSection
        title={t("waste.add")}
        subtitle={t("waste.subtitle")}
        style={{
          marginBottom: theme.spacing.xl,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: theme.spacing.lg,
          }}
        >
          {/* ==================================================
    WASTE DATE
================================================== */}

<div style={{ maxWidth: 320 }}>
  <AppFormField
    label={t("common.date")}
    required
  >
    <AppInput
      type="date"
      value={businessDate || ""}
      onChange={(e) =>
        setBusinessDate(e.target.value)
      }
    />
  </AppFormField>
  {/* ==================================================
    WASTE BRANCH
================================================== */}

{branchSelectionRequired && (
  <div style={{ maxWidth: 320 }}>
    <AppFormField
      label={t("common.branch")}
      required
    >
      <AppSelect
        value={selectedWasteBranch}
        onChange={(e) =>
          setSelectedWasteBranch(e.target.value)
        }
      >
        <option value="">
          {lang === "ar"
            ? "اختر الفرع لتسجيل الهدر"
            : "Select branch for waste"}
        </option>

        {visibleBranches.map((branch) => (
          <option
            key={branch.id}
            value={branch.id}
          >
            {branch.name}
          </option>
        ))}
      </AppSelect>
    </AppFormField>
  </div>
)}
</div>
          {/* ==================================================
              ITEMS
          ================================================== */}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: theme.spacing.md,
            }}
          >
            {items.map((item, index) => {
              const availableStock =
                getProductStock(
                  item.productId
                );

              const categoryProducts =
                getProductsForCategory(
                  item.productCategory
                );

              const selectedProduct =
                products.find(
                  (product) =>
                    product.id ===
                    item.productId
                );

              return (
                <AppCard
                  key={index}
                  padding="lg"
                  style={itemCardStyle}
                >
                  {/* ==================================================
                      ITEM HEADER
                  ================================================== */}

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent:
                        "space-between",
                      gap: theme.spacing.md,
                      marginBottom:
                        theme.spacing.lg,
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: theme.spacing.sm,
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius:
                            theme.radius.md,
                          background:
                            theme.colors.dangerSoft,
                          color:
                            theme.colors.danger,
                          display: "flex",
                          alignItems: "center",
                          justifyContent:
                            "center",
                          flexShrink: 0,
                        }}
                      >
                        <PackageX size={18} />
                      </div>

                      <div
                        style={{
                          minWidth: 0,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 700,
                            color:
                              theme.colors.text,
                          }}
                        >
                          {t("waste.product")}{" "}
                          {index + 1}
                        </div>

                        {selectedProduct && (
                          <div
                            style={{
                              marginTop: 3,
                              fontSize: 12,
                              color:
                                theme.colors
                                  .textSecondary,
                              maxWidth: 300,
                              overflow: "hidden",
                              textOverflow:
                                "ellipsis",
                              whiteSpace:
                                "nowrap",
                            }}
                          >
                            {selectedProduct.name}
                          </div>
                        )}
                      </div>
                    </div>

                    {items.length > 1 && (
                      <AppButton
                        variant="ghost"
                        size="sm"
                        leftIcon={
                          <Trash2 size={15} />
                        }
                        onClick={() =>
                          removeRow(index)
                        }
                        style={{
                          color:
                            theme.colors.danger,
                          flexShrink: 0,
                        }}
                      >
                        {t(
                          "waste.removeItem"
                        )}
                      </AppButton>
                    )}
                  </div>

                  {/* ==================================================
                      BASIC FIELDS
                  ================================================== */}

                  <div
                    style={responsiveGridStyle}
                  >
                    {/* ======================================
                        CATEGORY
                    ====================================== */}

                    <AppFormField
                      label={t(
                        "products.category"
                      )}
                      required
                    >
                      <AppSelect
                        value={
                          item.productCategory ||
                          ""
                        }
                        onChange={(e) =>
                          updateItem(
                            index,
                            "productCategory",
                            e.target.value
                          )
                        }
                      >
                        <option value="">
                          {t(
                            "products.selectCategory"
                          )}
                        </option>

                        {categoryOptions.map(
                          (category) => (
                            <option
                              key={
                                category.value
                              }
                              value={
                                category.value
                              }
                            >
                              {category.label}
                            </option>
                          )
                        )}
                      </AppSelect>
                    </AppFormField>

                    {/* ======================================
                        PRODUCT
                    ====================================== */}

                    <AppFormField
                      label={t(
                        "products.select"
                      )}
                      required
                    >
                      <AppSelect
                        value={
                          item.productId || ""
                        }
                        disabled={
                          !item.productCategory
                        }
                        onChange={(e) =>
                          updateItem(
                            index,
                            "productId",
                            e.target.value
                          )
                        }
                      >
                        <option value="">
                          {!item.productCategory
                            ? t(
                                "products.selectCategory"
                              )
                            : t(
                                "products.select"
                              )}
                        </option>

                        {categoryProducts.map(
                          (product) => {
                            const stock =
                              getProductStock(
                                product.id
                              );

                            return (
                              <option
                                key={
                                  product.id
                                }
                                value={
                                  product.id
                                }
                                disabled={
                                  stock <= 0
                                }
                              >
                                {product.name}
                                {stock <= 0
                                  ? ` — ${t(
                                      "products.outOfStock"
                                    )}`
                                  : ""}
                              </option>
                            );
                          }
                        )}
                      </AppSelect>
                    </AppFormField>

                    {/* ======================================
                        QUANTITY
                    ====================================== */}

                    <AppFormField
                      label={t(
                        "common.qty"
                      )}
                      required
                    >
                      <AppInput
                        type="number"
                        min="1"
                        step="1"
                        max={
                          availableStock > 0
                            ? availableStock
                            : undefined
                        }
                        value={
                          item.quantity || ""
                        }
                        disabled={
                          !item.productId ||
                          availableStock <= 0
                        }
                        placeholder={t(
                          "common.qty"
                        )}
                        onChange={(e) =>
                          updateItem(
                            index,
                            "quantity",
                            e.target.value
                          )
                        }
                      />
                    </AppFormField>



                    {/* ======================================
                        WASTE TYPE
                    ====================================== */}

                    <AppFormField
                      label={t("waste.type")}
                      required
                    >
                      <AppSelect
                        value={
                          item.wasteType || ""
                        }
                        disabled={
                          !item.productId
                        }
                        onChange={(e) =>
                          updateItem(
                            index,
                            "wasteType",
                            e.target.value
                          )
                        }
                      >
                        <option value="">
                          {t(
                            "waste.selectType"
                          )}
                        </option>

                        <option
                          value={
                            WASTE_TYPES.TESTER
                          }
                        >
                          {t(
                            "waste.types.tester"
                          )}
                        </option>

                        <option
                          value={
                            WASTE_TYPES.ATASHEH
                          }
                        >
                          {t(
                            "waste.types.atasheh"
                          )}
                        </option>

                        <option
                          value={
                            WASTE_TYPES.DAMAGE
                          }
                        >
                          {t(
                            "waste.types.damage"
                          )}
                        </option>

                        <option
                          value={
                            WASTE_TYPES.OTHER
                          }
                        >
                          {t(
                            "waste.types.other"
                          )}
                        </option>
                      </AppSelect>
                    </AppFormField>
                  </div>

                  {/* ==================================================
                      OTHER NOTES
                  ================================================== */}

                  {item.wasteType ===
                    WASTE_TYPES.OTHER && (
                    <div
                      style={{
                        marginTop:
                          theme.spacing.lg,
                      }}
                    >
                      <AppFormField
                        label={t(
                          "waste.notes"
                        )}
                        required
                      >
                        <AppTextarea
                          value={
                            item.note || ""
                          }
                          onChange={(e) =>
                            updateItem(
                              index,
                              "note",
                              e.target.value
                            )
                          }
                          placeholder={t(
                            "waste.otherNotesPlaceholder"
                          )}
                          rows={3}
                        />
                      </AppFormField>
                    </div>
                  )}

                  {/* ==================================================
                      STOCK INFO
                  ================================================== */}

                  {item.productId && (
                    <div
                      style={{
                        marginTop:
                          theme.spacing.md,
                        padding:
                          theme.spacing.sm,
                        borderRadius:
                          theme.radius.md,
                        background:
                          availableStock > 0
                            ? theme.colors
                                .cardSoft
                            : theme.colors
                                .dangerSoft,
                        color:
                          availableStock > 0
                            ? theme.colors
                                .textSecondary
                            : theme.colors
                                .danger,
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      {availableStock > 0
                        ? `${t(
                            "products.available"
                          )}: ${availableStock}`
                        : t(
                            "products.outOfStock"
                          )}
                    </div>
                  )}
                </AppCard>
              );
            })}
          </div>

          {/* ==================================================
              ADD ITEM
          ================================================== */}

          <div>
            <AppButton
              variant="outlinePrimary"
              size="md"
              leftIcon={<Plus size={17} />}
              onClick={addRow}
            >
              {t("waste.addItem")}
            </AppButton>
          </div>

          {/* ==================================================
              SUBMIT
          ================================================== */}

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              paddingTop:
                theme.spacing.sm,
            }}
          >
            <AppButton
              variant="danger"
              size="lg"
              fullWidth
              loading={isSubmitting}
              disabled={
                isSubmitting ||
                !historyBranchToUse ||
                historyBranchToUse === "all" ||
                (branchSelectionRequired && !selectedWasteBranch)
              }
              leftIcon={
                <Recycle size={18} />
              }
              onClick={handleWaste}
            >
              {t("waste.add")}
            </AppButton>
          </div>
        </div>
      </AppSection>
      )}
      {/* ==================================================
          HISTORY
      ================================================== */}

      <AppSection
        title={t("waste.history")}
        subtitle={`${formatInteger(filteredWasteOperations.length, lang)} / ${formatInteger(wasteOperations.length, lang)} ${t("waste.operations")}`}
      >
        <AppFilterBar
  actions={
    <AppButton
      variant="secondary"
      onClick={resetWasteFilters}
    >
      {lang === "ar" ? "مسح الفلاتر" : "Clear Filters"}
    </AppButton>
  }
>
  <AppFormField label={t("common.search")}>
    <AppInput
      value={searchQuery}
      onChange={(e) => setSearchQuery(e.target.value)}
      placeholder={
        lang === "ar"
          ? "ابحث باسم المنتج أو الملاحظات"
          : "Search product or notes"
      }
    />
  </AppFormField>

  <AppFormField label={t("common.from")}>
    <AppInput
      type="date"
      value={fromDate}
      onChange={(e) => setFromDate(e.target.value)}
    />
  </AppFormField>

  <AppFormField label={t("common.to")}>
    <AppInput
      type="date"
      value={toDate}
      onChange={(e) => setToDate(e.target.value)}
    />
  </AppFormField>

  <AppFormField label={t("common.branch")}>
    <AppSelect
      value={branchFilter}
      onChange={(e) => setBranchFilter(e.target.value)}
    >
      <option value="all">
        {lang === "ar" ? "كل الفروع" : "All Branches"}
      </option>

      {visibleBranches.map((branch) => (
        <option key={branch.id} value={branch.id}>
          {branch.name}
        </option>
      ))}
    </AppSelect>
  </AppFormField>

  <AppFormField label={t("waste.type")}>
    <AppSelect
      value={typeFilter}
      onChange={(e) => setTypeFilter(e.target.value)}
    >
      <option value="all">
        {lang === "ar" ? "كل الأنواع" : "All Types"}
      </option>

      <option value={WASTE_TYPES.TESTER}>
        {getWasteTypeLabel(WASTE_TYPES.TESTER)}
      </option>

      <option value={WASTE_TYPES.ATASHEH}>
        {getWasteTypeLabel(WASTE_TYPES.ATASHEH)}
      </option>

      <option value={WASTE_TYPES.DAMAGE}>
        {getWasteTypeLabel(WASTE_TYPES.DAMAGE)}
      </option>

      <option value={WASTE_TYPES.OTHER}>
        {getWasteTypeLabel(WASTE_TYPES.OTHER)}
      </option>
    </AppSelect>
  </AppFormField>
</AppFilterBar>
        {filteredWasteOperations.length === 0 ? (
          <AppEmptyState
            icon={<Recycle size={30} color={theme.colors.muted} />}
            title={
  wasteOperations.length === 0
    ? t("waste.noWaste")
    : lang === "ar"
      ? "لا توجد نتائج مطابقة"
      : "No matching results"
}
description={
  wasteOperations.length === 0
    ? t("waste.noWasteDescription")
    : lang === "ar"
      ? "جرّب تغيير الفلاتر أو امسحها لعرض كل العمليات"
      : "Try changing or clearing the filters"
}
          />
        ) : (
          <>
            {/* DESKTOP */}
            <div
              className="waste-history-desktop"
              style={{ display: "none" }}
            >
              <div style={{ overflowX: "auto" }}>
                <div
                  style={{
                    minWidth: 760,
                    display: "grid",
                    gridTemplateColumns: "1.5fr 2fr 1fr 1.5fr 34px",
                    gap: theme.spacing.md,
                    padding: theme.spacing.md,
                    background: theme.colors.cardSoft,
                    borderRadius: theme.radius.md,
                    marginBottom: theme.spacing.sm,
                    fontSize: 12,
                    fontWeight: 700,
                    color: theme.colors.textSecondary,
                  }}
                >
                  <div>{t("common.date")}</div>
                  <div>{t("products.select")}</div>
                  <div>{t("common.qty")}</div>
                  <div>{t("waste.type")}</div>
                  <div />
                </div>

                {filteredWasteOperations.map((operation) => {
                  const typeLabels = Array.from(
                    new Set(
                      operation.items
                        .map((item) => item.wasteType)
                        .filter(Boolean)
                    )
                  );

                  return (
                    <button
                      key={operation.id}
                      type="button"
                      onClick={() => openOperationDetails(operation)}
                      style={{
                        width: "100%",
                        minWidth: 760,
                        display: "grid",
                        gridTemplateColumns: "1.5fr 2fr 1fr 1.5fr 34px",
                        gap: theme.spacing.md,
                        alignItems: "center",
                        padding: theme.spacing.md,
                        border: "none",
                        borderBottom: `1px solid ${theme.colors.border}`,
                        background: "transparent",
                        color: theme.colors.text,
                        textAlign: "start",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
                        {formatOperationDate(operation)}
                      </div>

                      <div style={{ fontWeight: 700 }}>
                        {operation.items.length === 1
                          ? getProductName(operation.items[0].productId)
                          : `${formatInteger(operation.items.length, lang)} ${t("waste.operations")}`}
                      </div>

                      <div>
                        <AppBadge color="danger">
                          {formatInteger(operation.totalQuantity, lang)}
                        </AppBadge>
                      </div>

                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {typeLabels.map((type) => (
                          <AppBadge
                            key={type}
                            color={type === WASTE_TYPES.OTHER ? "warning" : "primary"}
                          >
                            {getWasteTypeLabel(type)}
                          </AppBadge>
                        ))}
                      </div>

                      <ChevronRight size={17} color={theme.colors.textSecondary} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* MOBILE */}
            <div
              className="waste-history-mobile"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: theme.spacing.md,
              }}
            >
              {filteredWasteOperations.map((operation) => {
                const typeLabels = Array.from(
                  new Set(
                    operation.items
                      .map((item) => item.wasteType)
                      .filter(Boolean)
                  )
                );

                return (
                  <AppCard
                    key={operation.id}
                    padding="lg"
                    onClick={() => openOperationDetails(operation)}
                    style={{
                      border: `1px solid ${theme.colors.border}`,
                      cursor: "pointer",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: theme.spacing.md,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 700,
                            marginBottom: 4,
                          }}
                        >
                          {operation.items.length === 1
                            ? getProductName(operation.items[0].productId)
                            : `${formatInteger(operation.items.length, lang)} ${t("waste.operations")}`}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: theme.colors.textSecondary,
                          }}
                        >
                          {formatOperationDate(operation)}
                        </div>
                      </div>

                      <AppBadge
                        color="danger"
                        icon={<PackageX size={13} />}
                      >
                        {formatInteger(operation.totalQuantity, lang)}
                      </AppBadge>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: theme.spacing.sm,
                        marginTop: theme.spacing.md,
                      }}
                    >
                      {typeLabels.map((type) => (
                        <AppBadge
                          key={type}
                          color={type === WASTE_TYPES.OTHER ? "warning" : "primary"}
                        >
                          {getWasteTypeLabel(type)}
                        </AppBadge>
                      ))}

                      <AppBadge color="secondary">
                        {formatInteger(operation.items.length, lang)} {t("waste.addItem")}
                      </AppBadge>
                    </div>
                  </AppCard>
                );
              })}
            </div>
          </>
        )}
      </AppSection>

      {/* ==================================================
          OPERATION DETAILS DRAWER
      ================================================== */}

      <AppDrawer
  open={Boolean(selectedOperation)}
  onClose={closeOperationDetails}
  side={lang === "ar" ? "left" : "right"}
  width="460px"
>
  {selectedOperation && (
    <div style={{ padding: theme.spacing.xl }}>
      {/* HEADER */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: theme.spacing.md,
          marginBottom: theme.spacing.xl,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 800,
              marginBottom: 6,
            }}
          >
            {isEditingOperation
              ? lang === "ar"
                ? "تعديل عملية الهدر"
                : "Edit Waste Operation"
              : t("waste.history")}
          </div>

          <div
            style={{
              fontSize: 13,
              color: theme.colors.textSecondary,
            }}
          >
            {formatOperationDate(selectedOperation)}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: theme.spacing.sm,
          }}
        >
          {canEditWaste && !isEditingOperation && (
            <AppButton
              variant="secondary"
              size="sm"
              leftIcon={<Pencil size={15} />}
              onClick={() =>
                startEditingOperation(selectedOperation)
              }
            >
              {lang === "ar" ? "تعديل" : "Edit"}
            </AppButton>
          )}

          <button
            type="button"
            onClick={closeOperationDetails}
            disabled={isUpdatingWaste}
            title={t("common.cancel")}
            style={{
              width: 36,
              height: 36,
              border: `1px solid ${theme.colors.border}`,
              borderRadius: theme.radius.md,
              background: theme.colors.cardSoft,
              color: theme.colors.text,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: isUpdatingWaste ? "not-allowed" : "pointer",
            }}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {isEditingOperation ? (
        /* ==========================================
           EDIT FORM
        ========================================== */
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: theme.spacing.lg,
          }}
        >
          <AppFormField
            label={t("common.date")}
            required
          >
            <AppInput
              type="date"
              value={editBusinessDate}
              onChange={(e) =>
                setEditBusinessDate(e.target.value)
              }
            />
          </AppFormField>

          {editItems.map((item, index) => (
            <AppCard
              key={item.id || `new-waste-${index}`}
              padding="lg"
              style={{
                border: `1px solid ${theme.colors.border}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: theme.spacing.sm,
                  marginBottom: theme.spacing.md,
                }}
              >
                <strong>
                  {t("waste.product")} {index + 1}
                </strong>

                <AppButton
                  variant="ghost"
                  size="sm"
                  disabled={
                    isUpdatingWaste || editItems.length === 1
                  }
                  leftIcon={<Trash2 size={15} />}
                  onClick={() => removeEditItem(index)}
                  style={{ color: theme.colors.danger }}
                >
                  {t("waste.removeItem")}
                </AppButton>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: theme.spacing.md,
                }}
              >
                <AppFormField
                  label={t("products.select")}
                  required
                >
                  <AppSelect
                    value={item.productId}
                    disabled={isUpdatingWaste}
                    onChange={(e) =>
                      updateEditItem(
                        index,
                        "productId",
                        e.target.value
                      )
                    }
                  >
                    <option value="">
                      {t("products.select")}
                    </option>

                    {products.map((product) => (
                      <option
                        key={product.id}
                        value={product.id}
                      >
                        {product.name || product.id}
                      </option>
                    ))}
                  </AppSelect>
                </AppFormField>

                <AppFormField
                  label={t("common.qty")}
                  required
                >
                  <AppInput
                    type="number"
                    min="1"
                    step="1"
                    value={item.quantity}
                    disabled={isUpdatingWaste}
                    onChange={(e) =>
                      updateEditItem(
                        index,
                        "quantity",
                        e.target.value
                      )
                    }
                  />
                </AppFormField>

                <AppFormField
                  label={t("waste.type")}
                  required
                >
                  <AppSelect
                    value={item.wasteType}
                    disabled={isUpdatingWaste}
                    onChange={(e) =>
                      updateEditItem(
                        index,
                        "wasteType",
                        e.target.value
                      )
                    }
                  >
                    <option value="">
                      {t("waste.selectType")}
                    </option>

                    <option value={WASTE_TYPES.TESTER}>
                      {t("waste.types.tester")}
                    </option>

                    <option value={WASTE_TYPES.ATASHEH}>
                      {t("waste.types.atasheh")}
                    </option>

                    <option value={WASTE_TYPES.DAMAGE}>
                      {t("waste.types.damage")}
                    </option>

                    <option value={WASTE_TYPES.OTHER}>
                      {t("waste.types.other")}
                    </option>
                  </AppSelect>
                </AppFormField>

                {item.wasteType === WASTE_TYPES.OTHER && (
                  <AppFormField
                    label={t("waste.notes")}
                    required
                  >
                    <AppTextarea
                      value={item.note}
                      disabled={isUpdatingWaste}
                      onChange={(e) =>
                        updateEditItem(
                          index,
                          "note",
                          e.target.value
                        )
                      }
                      placeholder={t(
                        "waste.otherNotesPlaceholder"
                      )}
                      rows={3}
                    />
                  </AppFormField>
                )}
              </div>
            </AppCard>
          ))}

          <AppButton
            variant="outlinePrimary"
            leftIcon={<Plus size={16} />}
            disabled={isUpdatingWaste}
            onClick={addEditItem}
          >
            {t("waste.addItem")}
          </AppButton>

          {editError && (
            <div
              role="alert"
              style={{
                padding: theme.spacing.md,
                borderRadius: theme.radius.md,
                background: theme.colors.dangerSoft,
                color: theme.colors.danger,
                fontSize: 13,
              }}
            >
              {editError}
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: theme.spacing.sm,
            }}
          >
            <AppButton
              variant="secondary"
              fullWidth
              disabled={isUpdatingWaste}
              onClick={cancelEditingOperation}
            >
              {t("common.cancel")}
            </AppButton>

            <AppButton
              variant="primary"
              fullWidth
              loading={isUpdatingWaste}
              disabled={isUpdatingWaste}
              onClick={handleSaveWasteEdit}
            >
              {lang === "ar" ? "حفظ التعديلات" : "Save Changes"}
            </AppButton>
          </div>
        </div>
      ) : (
        /* ==========================================
           OPERATION DETAILS
        ========================================== */
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: theme.spacing.md,
              marginBottom: theme.spacing.xl,
            }}
          >
            <div
              style={{
                padding: theme.spacing.md,
                background: theme.colors.cardSoft,
                borderRadius: theme.radius.md,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: theme.colors.textSecondary,
                }}
              >
                {t("common.qty")}
              </div>

              <div
                style={{
                  marginTop: 5,
                  fontSize: 20,
                  fontWeight: 800,
                }}
              >
                {formatInteger(selectedOperation.totalQuantity, lang)}
              </div>
            </div>

            <div
              style={{
                padding: theme.spacing.md,
                background: theme.colors.cardSoft,
                borderRadius: theme.radius.md,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: theme.colors.textSecondary,
                }}
              >
                {t("waste.operations")}
              </div>

              <div
                style={{
                  marginTop: 5,
                  fontSize: 20,
                  fontWeight: 800,
                }}
              >
                {formatInteger(selectedOperation.items.length, lang)}
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: theme.spacing.md,
            }}
          >
            {selectedOperation.items.map((item, index) => (
              <div
                key={item.id || `${item.productId}-${index}`}
                style={{
                  padding: theme.spacing.lg,
                  border: `1px solid ${theme.colors.border}`,
                  borderRadius: theme.radius.lg,
                  background: theme.colors.cardSoft,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: theme.spacing.md,
                    marginBottom: theme.spacing.md,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 15,
                      }}
                    >
                      {getProductName(item.productId)}
                    </div>

                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 12,
                        color: theme.colors.textSecondary,
                      }}
                    >
                      {t("waste.product")} {index + 1}
                    </div>
                  </div>

                  <AppBadge color="danger">
                    {formatInteger(item.quantity, lang)}
                  </AppBadge>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: theme.spacing.sm,
                    marginBottom: item.note
                      ? theme.spacing.md
                      : 0,
                  }}
                >
                  <AppBadge
                    color={
                      item.wasteType === WASTE_TYPES.OTHER
                        ? "warning"
                        : "primary"
                    }
                  >
                    {getWasteTypeLabel(item.wasteType)}
                  </AppBadge>
                </div>

                {item.note && (
                  <div
                    style={{
                      padding: theme.spacing.md,
                      background: theme.colors.card,
                      borderRadius: theme.radius.md,
                      color: theme.colors.textSecondary,
                      fontSize: 13,
                      lineHeight: 1.6,
                    }}
                  >
                    {item.note}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )}
</AppDrawer>

      {/* ==================================================
          TOAST
      ================================================== */}

      {showToast && (
        <div
          role="status"
          style={{
            position: "fixed",
            left: "50%",
            bottom: 24,
            transform:
              "translateX(-50%)",
            zIndex: 9999,
            maxWidth:
              "calc(100vw - 32px)",
            padding: "12px 18px",
            borderRadius:
              theme.radius.md,
            background:
              theme.colors.primary,
            color:
              theme.colors.white,
            fontSize: 14,
            fontWeight: 600,
            boxShadow:
              theme.shadow.lg,
            textAlign: "center",
          }}
        >
          {localizeNotificationMessage(toastText, lang)}
        </div>
      )}

      {/* ==================================================
          RESPONSIVE STYLE
      ================================================== */}

      <style>
        {`
          @media (min-width: 768px) {
            .waste-history-desktop {
              display: block !important;
            }

            .waste-history-mobile {
              display: none !important;
            }
          }

          @media (max-width: 767px) {
            .waste-history-desktop {
              display: none !important;
            }

            .waste-history-mobile {
              display: flex !important;
            }
          }

          @media (max-width: 640px) {
            .waste-page {
              padding: 16px !important;
            }
          }
        `}
      </style>
    </div>
  );
}