import { useTranslate } from "../../../../useTranslate";
import { localizeProductCategory } from "../../../../utils/productLabels";
import {
  Trash2,
  Package,
} from "lucide-react";

import AppCard from "../../../../components/ui/AppCard";
import { theme } from "../../../../theme";


export default function CartItem({
  item,
  disabled = false,
  onRemove,
  onUpdateQuantity,
}) {

  const { t } = useTranslate();

  const quantity =
    Number(item.purchaseQuantity || 1);


  return (

    <AppCard
  style={{
    padding: 12,

    borderRadius: 16,

    background: theme.colors.card,

    boxShadow:
      "0 4px 16px color-mix(in srgb, var(--aps-brand-800) 6%, transparent)",

    flexShrink: 0,
  }}
>

      <div

        style={{

          display:"flex",

          alignItems:"center",

          gap:10,

          direction:"rtl",

        }}

      >



        {/* Product */}

        <div

          style={{

            flex:1,

            display:"flex",

            alignItems:"center",

            gap:8,

            minWidth:0,

          }}

        >

          <div

            style={{

              width:34,

              height:34,

              borderRadius:12,

              background:
                theme.colors.primarySoft,

              color:
                theme.colors.primary,

              display:"flex",

              alignItems:"center",

              justifyContent:"center",

              flexShrink:0,

            }}

          >

            <Package size={17}/>

          </div>



          <div

            style={{

              display:"flex",

              alignItems:"center",

              gap:7,

              minWidth:0,

            }}

          >

            <span

              style={{

                fontSize:13,

                fontWeight:800,

                color:
                  theme.colors.text,

              }}

            >

              {item.name ||
              item.productName}

            </span>


            <span

              style={{

                padding:"3px 8px",

                borderRadius:999,

                background:
                  theme.colors.primarySoft,

                color:
                  theme.colors.primary,

                fontSize:10,

                fontWeight:700,

              }}

            >

              {localizeProductCategory(item.category, t)}

            </span>


          </div>


        </div>





        {/* Quantity */}

        <input
  type="number"
  min="1"
  value={quantity}
  disabled={disabled}
  onChange={(e)=>
    onUpdateQuantity(
      item.productId,
      Number(e.target.value) || 1
    )
  }
  style={{
    width:76,
    height:34,

    borderRadius:10,

    border:
      `1px solid ${theme.colors.border}`,

    background:"var(--aps-surface)",

    textAlign:"center",

    fontWeight:800,

    fontSize:14,

    outline:"none",

    color:
      theme.colors.text,

    direction:"ltr",

    padding:"0 6px",
  }}
/>





        {/* Delete */}

        <button

          type="button"

          disabled={disabled}

          onClick={onRemove}

          style={{

            width:34,

            height:34,

            borderRadius:10,

            border:
              "1px solid var(--aps-danger-soft)",

            background:
              "var(--aps-surface)",

            color:
              "var(--aps-danger)",

            display:"flex",

            alignItems:"center",

            justifyContent:"center",

            padding:0,

          }}

        >

          <Trash2
            size={16}
            strokeWidth={2.5}
          />

        </button>


      </div>


    </AppCard>

  );
}