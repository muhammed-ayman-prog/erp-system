import AppCard from "../../../components/ui/AppCard";
import AppButton from "../../../components/ui/AppButton";
import AppEmptyState from "../../../components/ui/AppEmptyState";
import { Archive, ArchiveRestore } from "lucide-react";

export default function ArchivedProducts({
  archivedProducts,
  handleRestoreProduct,
}) {
  return (
    <AppCard
      padding="lg"
      radius="lg"
      shadow="sm"
      style={{
        marginTop: "25px",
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
          <Archive size={18} />
          Archived Products
        </span>
      </h3>

      {archivedProducts.length === 0 ? (
        <AppEmptyState title="No archived products" />
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          {archivedProducts.map((product) => (
            <AppCard
              key={product.id}
              padding="md"
              radius="md"
              shadow="sm"
              bordered
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "15px",
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: "14px",
                    }}
                  >
                    {product.name}
                  </div>

                  <div
                    style={{
                      marginTop: "4px",
                      fontSize: "13px",
                      color: "var(--aps-brand-600)",
                    }}
                  >
                    {product.type}
                  </div>
                </div>

                <AppButton
                  type="button"
                  variant="success"
                  size="sm"
                  leftIcon={<ArchiveRestore size={14} />}
                  onClick={() =>
                    handleRestoreProduct(product)
                  }
                >
                  Restore
                </AppButton>
              </div>
            </AppCard>
          ))}
        </div>
      )}
    </AppCard>
  );
}