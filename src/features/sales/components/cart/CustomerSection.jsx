import {
  useEffect,
  useRef,
  useState
} from "react";
export default function CustomerSection({
  theme,
  t,
  employees,
  customerName,
  setCustomerName,

  customerPhone,
  setCustomerPhone,

  customerData,
  getCustomerTier,

  seller: selectedSeller,
  setSelectedSeller,

  showErrors,
  setShowErrors
}) {
const [showSellerMenu, setShowSellerMenu] =
  useState(false);
const sellerMenuRef = useRef(null);
useEffect(() => {

  function handleClickOutside(e) {

    if (
      sellerMenuRef.current &&
      !sellerMenuRef.current.contains(e.target)
    ) {

      setShowSellerMenu(false);
    }
  }

  document.addEventListener(
    "mousedown",
    handleClickOutside
  );

  return () => {

    document.removeEventListener(
      "mousedown",
      handleClickOutside
    );
  };

}, []);
const customerTier = customerData ? getCustomerTier(customerData) : null;
  return (
    <div style={{ marginTop: "15px" }}>

      <p>{t("customer.info")}</p>

      {/* Phone */}
      <input
        type="text"
        placeholder={t("customer.phone")}
        value={customerPhone}
        onChange={(e) => {

          setCustomerPhone(
            e.target.value
              .replace(/\s/g, "")
              .replace(/^\+2/, "")
          );

          setShowErrors(false);
        }}
        style={{
          width: "100%",
          padding: "10px",
          borderRadius: "10px",

          border:
            showErrors && !customerPhone
              ? "2px solid var(--aps-danger)"
              : `1px solid ${theme.colors.border}`,

          boxShadow:
            showErrors && !customerPhone
              ? "0 0 0 2px color-mix(in srgb, var(--aps-danger) 20%, transparent)"
              : "none"
        }}
      />

      {/* Name */}
      <input
        type="text"
        placeholder={t("customer.name")}
        value={customerName}
        onChange={(e) => {

          setCustomerName(e.target.value);

          setShowErrors(false);
        }}
        style={{
          width: "100%",
          padding: "10px",
          marginBottom: "8px",
          borderRadius: "10px",

          border:
            showErrors && !customerName
              ? "2px solid var(--aps-danger)"
              : `1px solid ${theme.colors.border}`,

          boxShadow:
            showErrors && !customerName
              ? "0 0 0 2px color-mix(in srgb, var(--aps-danger) 20%, transparent)"
              : "none"
        }}
      />

      {/* Tier */}
      {customerTier && (
        <div style={{ marginBottom: "10px" }}>
          <span
            aria-label={`${t("customer.tier")}: ${t(`customer.${customerTier.key}`)}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "7px",
              padding: "6px 11px",
              borderRadius: "999px",
              fontSize: "12px",
              fontWeight: "700",
              color: customerTier.color,
              background: customerTier.background,
              border: `1px solid ${customerTier.border}`,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "50%",
                background: "currentColor",
              }}
            />
            {t(`customer.${customerTier.key}`)}
          </span>
        </div>
      )}

      {/* Sales Name */}
      <div style={{ marginBottom: "10px" }}>

        <div
          ref={sellerMenuRef}

          style={{
            position: "relative"
          }}
        >

  <button
    type="button"
    aria-expanded={showSellerMenu}
    aria-haspopup="listbox"
    onClick={() =>
      setShowSellerMenu(
        !showSellerMenu
      )
    }

    style={{
      width: "100%",
      padding: "14px 16px",
      transition: "0.2s ease",
      boxShadow:
        showSellerMenu
          ? "0 0 0 4px color-mix(in srgb, var(--aps-brand-600) 12%, transparent)"
          : "none",
      borderRadius: "12px",

      border:
        showErrors && !selectedSeller
          ? "2px solid var(--aps-danger)"
          : `1px solid ${theme.colors.border}`,

      background: theme.colors.card,

      color:
        selectedSeller
          ? theme.colors.text
          : theme.colors.textSecondary,

      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",

      cursor: "pointer"
    }}
  >

    <span>
      {selectedSeller?.name ||
        t("cart.selectSeller")}
    </span>

    <span style={{
      fontSize: "12px",
      opacity: 0.7,
      transform:
        showSellerMenu
          ? "rotate(180deg)"
          : "rotate(0deg)",
      transition: "0.2s"
    }}>
      ▼
    </span>

  </button>

  {showSellerMenu && (

    <div
      style={{
        position: "absolute",

        top: "110%",
        left: 0,
        right: 0,

        background: theme.colors.card,

        border:
          `1px solid ${theme.colors.border}`,

        borderRadius: "18px",

        overflow: "hidden",

        zIndex: 50,

        padding: "8px",

        backdropFilter: "blur(12px)",

        boxShadow:
          "0 20px 50px color-mix(in srgb, var(--aps-text) 12%, transparent)"
      }}
    >

      {employees?.length ? (

  employees.map((employee, index) => (

        <button
          key={employee.id || index}

          type="button"

          onClick={() => {

            setSelectedSeller(employee);

            setShowSellerMenu(false);
          }}

          style={{
            width: "100%",

            padding: "12px 14px",

            border: "none",

            borderRadius: "12px",

            marginBottom: "4px",

            background:
              selectedSeller?.id === employee.id
                ? "color-mix(in srgb, var(--aps-brand-600) 12%, transparent)"
                : "transparent",

            color: theme.colors.text,

            textAlign: "start",

            cursor: "pointer",

            display: "flex",
            alignItems: "center",
            gap: "10px",

            transition: "0.18s ease"
          }}
          onMouseEnter={(e) => {

            if (window.innerWidth <= 768) return;
            e.currentTarget.style.background =
              "color-mix(in srgb, var(--aps-brand-600) 8%, transparent)";
          }}

          onMouseLeave={(e) => {
            e.currentTarget.style.background =
              selectedSeller?.id === employee.id
                ? "color-mix(in srgb, var(--aps-brand-600) 12%, transparent)"
                : "transparent";
          }}
        >

          <>
          <div style={{
            width: "34px",
            height: "34px",

            borderRadius: "999px",

            background:
              "color-mix(in srgb, var(--aps-brand-600) 12%, transparent)",

            display: "flex",
            alignItems: "center",
            justifyContent: "center",

            fontSize: "13px",
            fontWeight: "700",
            color: "var(--aps-brand-600)"
          }}>
            {employee.name?.charAt(0)}
          </div>

          <div style={{
                display: "flex",
                flexDirection: "column",
                flex: 1
              }}>
            <span style={{
              fontWeight: "600",
              fontSize: "14px"
            }}>
              {employee.name}
            </span>

            <span style={{
              fontSize: "11px",
              color: "var(--aps-brand-600)"
            }}>
              {t(`roles.${employee.role || "seller"}`)}
            </span>
          </div>
        </>

        </button>

      ))
        ) : (

  <div style={{
    padding: "14px",
    textAlign: "center",
    fontSize: "13px",
    color: theme.colors.textSecondary
  }}>
    {t("cart.noSellers")}
  </div>

)}

    </div>

  )}

</div>

      </div>

    </div>
  );
}