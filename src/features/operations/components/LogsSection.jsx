import { formatInteger } from "../../../utils/numberFormat";
import { localizeProductCategory } from "../../../utils/productLabels";
import AppCard from "../../../components/ui/AppCard";
import AppInput from "../../../components/ui/AppInput";
import AppSelect from "../../../components/ui/AppSelect";
import AppButton from "../../../components/ui/AppButton";
import { Activity, ArrowLeftRight, Boxes, Scale, CalendarClock, RotateCcw } from "lucide-react";
import { getBusinessDateKey, normalizeBusinessDateKey, businessDateKeyToUtcDate } from "../../../utils/businessDay";

const getDateKey = (value) => normalizeBusinessDateKey(value) || getBusinessDateKey(value);

const formatDateOnly = (value, lang = "en") => {
  if (!value) return "—";
  const businessDateKey = normalizeBusinessDateKey(value);
  const date = businessDateKey
    ? businessDateKeyToUtcDate(businessDateKey)
    : value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { year: "numeric", month: "short", day: "numeric", timeZone: businessDateKey ? "UTC" : "Africa/Cairo" }).format(date);
};

const isBackdatedTransfer = (item) => {
  const transferDate = normalizeBusinessDateKey(item?.transferDate);
  const createdDate = getDateKey(item?.createdAt);
  return item?.actionType === "transfer" && Boolean(transferDate && createdDate && transferDate < createdDate);
};

export default function LogsSection({
  t,
  lang = "en",
  COLORS,

  productsAccordionOpen,

  search,
  setSearch,

  filterBranch,
  setFilterBranch,
  activityTypeFilter,
  setActivityTypeFilter,
  activityDateFrom,
  setActivityDateFrom,
  activityDateTo,
  setActivityDateTo,
  activityBackdatedOnly,
  setActivityBackdatedOnly,

  sortedBranches,
  getBranchName,

  activeLogTab,
  setActiveLogTab,

  filteredActivities,

  setSelectedActivity,

  productMap,
  productLogs,

  logSearch,
  setLogSearch,

  logFilter,
  setLogFilter,
}) {
  return (
    <>
      {!productsAccordionOpen && (
        <>
          {/* Activity and transfer history filters */}
          {activeLogTab === "activity" && <AppCard
            padding="lg"
            radius="lg"
            shadow="sm"
            bordered
            style={{
              marginTop: "25px",
              display: "grid",
              gap: 12,
            }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
              <AppInput
                type="text"
                placeholder={t("operations.searchTransferHistory")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <AppSelect
                value={filterBranch}
                onChange={(e) => setFilterBranch(e.target.value)}
              >
                <option value="">{t("branches.all")}</option>
                {sortedBranches.map((b) => (
                  <option key={b.id} value={b.id}>{getBranchName(b.id)}</option>
                ))}
              </AppSelect>
            </div>

            <>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, alignItems: "end" }}>
                  <div style={{ display: "grid", gap: 5 }}>
                    <label style={{ fontSize: 11, color: "#667085", fontWeight: 650 }}>{t("operations.activityTypeLabel")}</label>
                    <AppSelect value={activityTypeFilter} onChange={(e) => setActivityTypeFilter(e.target.value)}>
                      <option value="all">{t("operations.allActivityTypes")}</option>
                      <option value="transfers">{t("operations.transfersOnly")}</option>
                      <option value="adjustments">{t("operations.adjustmentsOnly")}</option>
                    </AppSelect>
                  </div>
                  <div style={{ display: "grid", gap: 5 }}>
                    <label style={{ fontSize: 11, color: "#667085", fontWeight: 650 }}>{t("operations.dateFrom")}</label>
                    <AppInput type="date" aria-label={t("operations.dateFrom")} value={activityDateFrom} max={activityDateTo || undefined} onChange={(e) => setActivityDateFrom(e.target.value)} />
                  </div>
                  <div style={{ display: "grid", gap: 5 }}>
                    <label style={{ fontSize: 11, color: "#667085", fontWeight: 650 }}>{t("operations.dateTo")}</label>
                    <AppInput type="date" aria-label={t("operations.dateTo")} value={activityDateTo} min={activityDateFrom || undefined} onChange={(e) => setActivityDateTo(e.target.value)} />
                  </div>
                </div>

                <div
                  dir="rtl"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                    paddingTop: 10,
                    borderTop: "1px solid var(--aps-border, #E8DED2)",
                  }}
                >
                  <label
                    dir="rtl"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "flex-start",
                      gap: 9,
                      flex: "0 0 auto",
                      width: "max-content",
                      maxWidth: "100%",
                      minWidth: "max-content",
                      whiteSpace: "nowrap",
                      padding: "9px 12px",
                      border: "1px solid var(--aps-border, #E8DED2)",
                      borderRadius: 11,
                      background: activityBackdatedOnly ? "var(--aps-brand-soft, #F8F0E8)" : "var(--aps-surface-soft, #FCFAF7)",
                      color: "var(--aps-brand-strong, #7A3609)",
                      fontSize: 13,
                      fontWeight: 650,
                      cursor: "pointer",
                      userSelect: "none",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7, whiteSpace: "nowrap" }}>
                      <CalendarClock size={16} aria-hidden="true" />
                      <span>{t("operations.backdatedOnly")}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={activityBackdatedOnly}
                      onChange={(e) => setActivityBackdatedOnly(e.target.checked)}
                      aria-label={t("operations.backdatedOnly")}
                      style={{
                        width: 16,
                        height: 16,
                        margin: 0,
                        flex: "0 0 16px",
                        accentColor: "var(--aps-brand, #965026)",
                        cursor: "pointer",
                      }}
                    />
                  </label>
                  <AppButton
                    type="button"
                    size="sm"
                    variant="ghost"
                    leftIcon={<RotateCcw size={14} />}
                    onClick={() => {
                      setSearch("");
                      setFilterBranch("");
                      setActivityTypeFilter("all");
                      setActivityDateFrom("");
                      setActivityDateTo("");
                      setActivityBackdatedOnly(false);
                    }}
                  >
                    {t("operations.clearTransferFilters")}
                  </AppButton>
                </div>
              </>
          </AppCard>}

          {/* Activity Logs */}
          <div
            style={{
              marginTop: "30px",
            }}
          >
            <h3
              style={{
                margin: 0,
                marginBottom: "20px",
                fontSize: "18px",
                fontWeight: 700,
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Activity size={18} />
                {t("operations.activityLog")}
              </span>
            </h3>

            {/* Tabs */}
            <div
              style={{
                display: "flex",
                gap: "10px",
                marginBottom: "20px",
                flexWrap: "wrap",
              }}
            >
              <AppButton
                size="lg"
                variant={
                  activeLogTab === "activity"
                    ? "primary"
                    : "secondary"
                }
                onClick={() =>
                  setActiveLogTab("activity")
                }
                style={{
                  flex: 1,
                  minWidth: "140px",
                }}
                leftIcon={<Activity size={16} />}
              >
                {t("logs.activity")}
              </AppButton>

              <AppButton
                size="lg"
                variant={
                  activeLogTab === "products"
                    ? "primary"
                    : "secondary"
                }
                onClick={() =>
                  setActiveLogTab("products")
                }
                style={{
                  flex: 1,
                  minWidth: "140px",
                }}
                leftIcon={<Boxes size={16} />}
              >
                {t("logs.products")}
              </AppButton>
            </div>

            {/* =========================
                ACTIVITY TAB
            ========================= */}
            {activeLogTab === "activity" && (
              <>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  {filteredActivities.map(
                    (item) => (
                      <AppCard
                        key={item.id}
                        bordered
                        padding="md"
                        radius="md"
                        shadow="sm"
                        onClick={() =>
                          setSelectedActivity(
                            item
                          )
                        }
                        style={{
                          cursor: "pointer",
                          transition:
                            "transform .2s ease, box-shadow .2s ease",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform =
                            "translateY(-2px)";

                          e.currentTarget.style.boxShadow =
                            "0 10px 24px rgba(15,23,42,.08)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform =
                            "translateY(0)";

                          e.currentTarget.style.boxShadow =
                            undefined;
                        }}
                      >
                        <p
                          style={{
                            margin: 0,
                            marginBottom: "8px",
                            fontWeight: 700,
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                            {item.actionType === "transfer" ? <ArrowLeftRight size={15} /> : <Scale size={15} />}
                            {item.actionType === "transfer" ? t("operations.transfer") : t("operations.adjust")}
                          </span>

                          {/* Reversed */}
                          {item.reversed && (
                            <span
                              style={{
                                color:
                                  COLORS.danger,
                                fontWeight: 700,
                                fontSize: "12px",
                                background:
                                  "#fee2e2",
                                padding:
                                  "3px 8px",
                                borderRadius:
                                  "8px",
                                marginLeft:
                                  "8px",
                              }}
                            >
                              {t(
                                "logs.reversed"
                              )}
                            </span>
                          )}
                        </p>

                        <p>
                          <strong>
                            {t(
                              "operations.product"
                            )}
                            :
                          </strong>{" "}
                          {productMap[
                            item.productId
                          ] ||
                            item.productId}
                        </p>

                        {item.actionType ===
                          "transfer" && (
                          <>
                            <p>
                              {
                                t(
                                  "operations.fromBranch"
                                )
                              }
                              :{" "}
                              {getBranchName(
                                item.fromBranch
                              )}
                            </p>

                            <p>
                              {
                                t(
                                  "operations.toBranch"
                                )
                              }
                              :{" "}
                              {getBranchName(
                                item.toBranch
                              )}
                            </p>
                          </>
                        )}

                        {item.actionType ===
                          "adjust" && (
                          <>
                            <p>
                              {
                                t(
                                  "branches.single"
                                )
                              }
                              :{" "}
                              {getBranchName(
                                item.branchId
                              )}
                            </p>

                            <p>
                              <strong>
                                {t(
                                  "operations.type"
                                )}
                                :
                              </strong>{" "}
                              {(
                                item.adjustType ||
                                item.type
                              ) ===
                              "increase"
                                ? `${t(
                                    "operations.increase"
                                  )} `
                                : `${t(
                                    "operations.decrease"
                                  )} `}
                            </p>

                            {item.reason && (
                              <p>
                                <strong>
                                  {t(
                                    "operations.reason"
                                  )}
                                  :
                                </strong>{" "}
                                {item.reason}
                              </p>
                            )}
                          </>
                        )}

                        <p
                          style={{
                            fontWeight: 700,
                          }}
                        >
                          {t("common.qty")}:{" "}
                          {formatInteger(item.qty, lang)}
                        </p>

                        <p>
                          <strong>
                            {t("users.title")}:
                          </strong>{" "}
                          {item.user}
                        </p>

                        {item.actionType === "transfer" ? (
                          <div style={{ display: "grid", gap: 6, paddingTop: 4 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", color: "#475467", fontSize: 12 }}>
                              <CalendarClock size={14} />
                              <strong>{t("operations.transferDate")}:</strong>
                              <span>{formatDateOnly(item.transferDate || getDateKey(item.createdAt), lang)}</span>
                              {isBackdatedTransfer(item) && (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, borderRadius: 999, padding: "3px 8px", background: "#FFF8EC", border: "1px solid #F2D3A5", color: "#8A4B08", fontSize: 10, fontWeight: 700 }}>
                                  {t("operations.backdatedTransfer")}
                                </span>
                              )}
                            </div>
                            <p style={{ margin: 0, fontSize: 12, color: "#667085" }}>
                              <strong>{t("operations.transferRegisteredAt")}:</strong>{" "}
                              {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString(lang === "ar" ? "ar-EG" : "en-US") : new Date(item.createdAt).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}
                            </p>
                          </div>
                        ) : (
                          <p style={{ marginBottom: 0, fontSize: "13px", color: "#6b7280" }}>
                            {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString(lang === "ar" ? "ar-EG" : "en-US") : new Date(item.createdAt).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}
                          </p>
                        )}
                      </AppCard>
                    )
                  )}
                </div>

                {filteredActivities.length ===
                  0 && (
                  <div
                    style={{
                      textAlign: "center",
                      marginTop: "20px",
                    }}
                  >
                    {t(
                      "operations.noResults"
                    )}{" "}

                  </div>
                )}
              </>
            )}

            {/* =========================
                PRODUCT LOGS TAB
            ========================= */}
            {activeLogTab === "products" && (
              <>
                <AppInput
                  type="text"
                  placeholder={t(
                    "logs.search"
                  )}
                  value={logSearch}
                  onChange={(e) =>
                    setLogSearch(
                      e.target.value
                    )
                  }
                />

                <AppSelect
                  value={logFilter}
                  onChange={(e) =>
                    setLogFilter(
                      e.target.value
                    )
                  }
                >
                  <option value="">
                    {t("common.all")}
                  </option>

                  <option value="create">
                    {" "}
                    {t(
                      "logs.productCreated"
                    )}
                  </option>

                  <option value="edit">
                    {" "}
                    {t(
                      "logs.productEdited"
                    )}
                  </option>

                  <option value="archive">
                    {" "}
                    {t(
                      "logs.productArchived"
                    )}
                  </option>

                  <option value="restore">
                    {" "}
                    {t(
                      "logs.productRestored"
                    )}
                  </option>
                </AppSelect>

                <div
                  style={{
                    display: "flex",
                    flexDirection:
                      "column",
                    gap: "10px",
                  }}
                >
                  {productLogs
                    .filter((log) => {
                      const matchesSearch =
                        (
                          log.productName ||
                          ""
                        )
                          .toLowerCase()
                          .includes(
                            logSearch.toLowerCase()
                          );

                      const matchesFilter =
                        !logFilter ||
                        log.action ===
                          logFilter;

                      return (
                        matchesSearch &&
                        matchesFilter
                      );
                    })
                    .map((log, index) => (
                      <AppCard
                        key={
                          log.id ||
                          `${log.action}-${log.productName}-${index}`
                        }
                        bordered
                        padding="md"
                        radius="md"
                        shadow="sm"
                      >
                        <p
                          style={{
                            margin: 0,
                            marginBottom:
                              "8px",
                            fontWeight: 700,
                          }}
                        >
                          {log.action ===
                          "create"
                            ? ` ${t(
                                "logs.productCreated"
                              )}`
                            : log.action ===
                              "archive"
                            ? ` ${t(
                                "logs.productArchived"
                              )}`
                            : log.action ===
                              "restore"
                            ? ` ${t(
                                "logs.productRestored"
                              )}`
                            : ` ${t(
                                "logs.productEdited"
                              )}`}
                        </p>

                        <p>
                          <strong>
                            {t(
                              "operations.product"
                            )}
                            :
                          </strong>{" "}
                          {log.productName}
                        </p>

                        <p>
                          <strong>
                            {t(
                              "operations.type"
                            )}
                            :
                          </strong>{" "}
                          {localizeProductCategory(log.type, t)}
                        </p>

                        <p>
                          <strong>
                            {t("users.single")}:
                          </strong>{" "}
                          {log.user}
                        </p>

                        <p
                          style={{
                            marginBottom: 0,
                            fontSize: "13px",
                            color:
                              "#6b7280",
                          }}
                        >
                          {log.createdAt
                            ?.toDate
                            ? new Date(
                                log.createdAt.toDate()
                              ).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")
                            : t(
                                "common.noData"
                              )}
                        </p>
                      </AppCard>
                    ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}