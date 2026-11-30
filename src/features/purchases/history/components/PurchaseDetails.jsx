import { Package, CheckCircle } from "lucide-react";

import { theme } from "../../../../theme";
import { useTranslate } from "../../../../useTranslate";

import UndoButton from "./UndoButton";
import usePurchaseStockDetails from "../hooks/usePurchaseStockDetails";
import { getRecordBusinessDate, businessDateKeyToUtcDate } from "../../../../utils/businessDay";

const quantityIsAvailable = (value) =>
  value !== null &&
  value !== undefined &&
  value !== "" &&
  Number.isFinite(Number(value));


export default function PurchaseDetails({
  purchase,
  productsMap = {},
}) {

  const { t, lang } = useTranslate();
  const {
    movements,
    loading: movementsLoading,
    error: movementsError,
    unavailable: movementsUnavailable,
  } = usePurchaseStockDetails(purchase?.id, purchase?.branchId);

  const items =
    purchase?.items || [];



  if (!items.length) {

    return (
      <div
        style={{
          textAlign:"center",
          padding:20,
          color:
            theme.colors.textSecondary,
        }}
      >
        {t("common.noData")}
      </div>
    );

  }



  const getProductName = (productId) => {

    return (
      productsMap[productId]?.name ||
      items.find((item) => item.productId === productId)?.name ||
      productId ||
      "-"
    );

  };



  const totalQuantity =
    items.reduce(
      (sum,item)=>
        sum +
        Number(
          item.quantity || 0
        ),
      0
    );



  return (

    <div
      style={{
        display:"flex",
        flexDirection:"column",
        gap:16,
      }}
    >


      {/* Title */}

      <div
        style={{
          fontWeight:800,

          fontSize:16,

          color:
            theme.colors.text,
        }}
      >
        {t("common.details")}
      </div>



      {/* Products */}

      <div
        style={{
          display:"flex",
          flexDirection:"column",
          gap:10,
        }}
      >

        {
          items.map(
            (item,index)=>(

              <div
                key={index}

                style={{
                  display:"flex",

                  alignItems:"center",

                  justifyContent:"space-between",

                  padding:14,

                  background:
                    theme.colors.card,

                  border:
                    `1px solid ${theme.colors.border}`,

                  borderRadius:12,
                }}
              >


                <div
                  style={{
                    display:"flex",

                    alignItems:"center",

                    gap:10,
                  }}
                >

                  <Package
                    size={18}
                    color={
                      theme.colors.primary
                    }
                  />


                  <span
                    style={{
                      fontWeight:700,
                    }}
                  >
                    {
                      getProductName(
                        item.productId
                      )
                    }
                  </span>

                </div>



                <span
                  style={{
                    fontWeight:800,
                  }}
                >
                  {item.quantity}
                </span>


              </div>

            )
          )
        }


      </div>



      {/* Summary */}

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontWeight: 800, fontSize: 16, color: theme.colors.text }}>
          {t("purchaseMovement.stockMovements")}
        </div>
        {movementsLoading && <div>{t("common.loading")}</div>}
        {movementsError && <div role="alert">{t("purchaseMovement.timelineError")}</div>}
        {!movementsLoading && !movementsError &&
          (movementsUnavailable || movements.length === 0) && (
          <div style={{ color: theme.colors.textSecondary }}>
            {t("purchaseMovement.movementDetailsUnavailable")}
          </div>
        )}
        {movements.map((movement) => {
          const isUndo = movement.type !== "purchase";
          const before = movement.before ?? t("purchaseMovement.unavailable");
          const after = movement.after ?? t("purchaseMovement.unavailable");
          const quantity = Number(movement.quantity);
          const createdAt = movement.createdAt?.toDate?.() ||
            (movement.createdAt?.seconds ? new Date(movement.createdAt.seconds * 1000) : null);
          const movementBusinessDate = getRecordBusinessDate(movement, ["createdAt"]);
          const movementDate = businessDateKeyToUtcDate(movementBusinessDate);
          const movementDateLabel = movementDate
            ? movementDate.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { timeZone: "UTC" })
            : t("purchaseMovement.unavailable");
          const movementTimeLabel = createdAt
            ? createdAt.toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" })
            : "";
          return (
            <div key={movement.id} style={{ border: `1px solid ${theme.colors.border}`, borderRadius: 10, padding: 12 }}>
              <div>{productsMap[movement.productId]?.name || movement.productName || movement.productId || t("purchaseMovement.unavailable")}</div>
              <div>{t(isUndo ? "purchaseMovement.undoMovement" : "purchaseMovement.purchaseMovement")} · {movement.branchName || movement.branchId || t("purchaseMovement.unavailable")}</div>
              <div>{t("common.date")}: {movementDateLabel}{movementTimeLabel ? ` · ${movementTimeLabel}` : ""}</div>
              <div>{t("common.quantity")}: {quantityIsAvailable(movement.quantity) ? `${isUndo ? "−" : "+"}${Math.abs(quantity)}` : t("purchaseMovement.unavailable")}</div>
              <div>{t("purchaseMovement.beforeQuantity")}: {before} · {t("purchaseMovement.afterQuantity")}: {after}</div>
              <div>{t("common.user")}: {movement.userName || movement.userId || t("purchaseMovement.unavailable")}</div>
            </div>
          );
        })}
        {purchase.undone && !movements.some((movement) =>
          movement.type === "undo_purchase" || movement.type === "purchase_undo"
        ) && (
          <div style={{ color: theme.colors.textSecondary }}>
            {t("purchaseMovement.undoDetailsUnavailable")}
          </div>
        )}
      </section>

      <div
        style={{
          display:"flex",

          gap:12,

          flexWrap:"wrap",
        }}
      >


        <div
          style={{
            flex:1,

            minWidth:150,

            padding:14,

            background:
              theme.colors.card,

            border:
              `1px solid ${theme.colors.border}`,

            borderRadius:12,
          }}
        >

          <div
            style={{
              fontSize:13,
              color:
                theme.colors.textSecondary,
            }}
          >
            {t(
              "purchaseHistory.totalItems"
            )}
          </div>


          <strong>
            {items.length}
          </strong>


        </div>



        <div
          style={{
            flex:1,

            minWidth:150,

            padding:14,

            background:
              theme.colors.card,

            border:
              `1px solid ${theme.colors.border}`,

            borderRadius:12,
          }}
        >

          <div
            style={{
              fontSize:13,

              color:
                theme.colors.textSecondary,
            }}
          >
            {t(
              "purchaseHistory.totalQuantity"
            )}
          </div>


          <strong>
            {totalQuantity}
          </strong>


        </div>


      </div>



      {/* Status / Undo */}

      {
        purchase.undone ? (

          <div
            style={{
              display:"flex",

              alignItems:"center",

              gap:8,

              padding:14,

              borderRadius:12,

              background:"var(--aps-surface-soft)",

              color:"var(--aps-success)",

              fontWeight:700,
            }}
          >

            <CheckCircle size={18}/>

            {t(
              "purchaseHistory.undoneMessage"
            )}

          </div>


        ) : (

          <UndoButton
            purchase={purchase}
          />

        )
      }


    </div>

  );

}
