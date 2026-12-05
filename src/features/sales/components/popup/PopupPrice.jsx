import { formatInteger } from "../../../../utils/numberFormat";
export default function PopupPrice({
  price,
  lang,
  t
}) {

  return (
    <p className="popup-price">

      {t("common.price")}

      :{" "}

      {formatInteger(price || 0, lang)}

      {" "}{t("common.currency")}

    </p>
  );
}