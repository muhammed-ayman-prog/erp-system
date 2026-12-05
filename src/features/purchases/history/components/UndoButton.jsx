import AsyncActionButton from "../../../../components/ui/AsyncActionButton";
import { useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import toast from "../../../../utils/localizedToast";

import { useTranslate } from "../../../../useTranslate";

import { undoPurchaseService } from "../services/undoPurchaseService";


export default function UndoButton({
  purchase,
  onUndoSuccess,
  compact = false,
}) {

  const { t } = useTranslate();

  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const confirmOpenRef = useRef(false);



  if (purchase.undone) {
    return null;
  }



  const handleUndo = () => {
    if (loading || confirmOpenRef.current) return;
    confirmOpenRef.current = true;
    setConfirmOpen(true);

    toast(
      (toastItem) => (

        <div
          style={{
            display:"flex",
            flexDirection:"column",
            gap:12,
          }}
        >

          <div
            style={{
              fontWeight:700,
            }}
          >
            {t("purchaseHistory.undoConfirm")}
          </div>


          <div
            style={{
              display:"flex",
              gap:8,
            }}
          >

            <AsyncActionButton
              onClick={async () => {

                toast.dismiss(toastItem.id);
                confirmOpenRef.current = false;
                setConfirmOpen(false);

                try {

                  setLoading(true);


                  await undoPurchaseService(
                    purchase
                  );


                  toast.success(
                    t("purchaseHistory.undoSuccess")
                  );
                  onUndoSuccess?.();


                } catch(error) {

                  console.error(error);


                  toast.error(
                    t("purchaseHistory.undoFailed")
                  );

                } finally {

                  setLoading(false);

                }

              }}

              style={{
                background:"var(--aps-danger)",
                color:"var(--aps-surface)",
                border:"none",
                borderRadius:8,
                padding:"6px 14px",
                cursor:"pointer",
                fontWeight:700,
              }}
            >
              {t("common.confirm")}
            </AsyncActionButton>



            <button
              onClick={() => {
                toast.dismiss(toastItem.id);
                confirmOpenRef.current = false;
                setConfirmOpen(false);
              }}

              style={{
                background:"var(--aps-bg)",
                border:"none",
                borderRadius:8,
                padding:"6px 14px",
                cursor:"pointer",
                fontWeight:700,
              }}
            >
              {t("common.cancel")}
            </button>


          </div>

        </div>

      ),

      {
        duration: Infinity,
      }

    );

  };



  return (
    <button
      onClick={handleUndo}
      disabled={loading || confirmOpen}

      style={{
        display:"flex",
        alignItems:"center",
        justifyContent:"center",
        gap:8,

        width: compact ? "auto" : "100%",
        minWidth: compact ? 154 : undefined,
        padding: compact ? "0 14px" : 0,

        height:42,

        border:"none",

        borderRadius:12,

        cursor:
          loading || confirmOpen
            ? "not-allowed"
            : "pointer",

        background:"var(--aps-danger)",

        color:"var(--aps-surface)",

        fontWeight:700,

        opacity:
          loading || confirmOpen
            ? .6
            : 1,
      }}
    >

      <RotateCcw size={17}/>

      {
        loading
          ? t("common.loading")
          : t("purchaseHistory.undo")
      }

    </button>
  );
}