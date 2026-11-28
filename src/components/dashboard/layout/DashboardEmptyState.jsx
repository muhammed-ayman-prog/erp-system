import { BarChart3 } from "lucide-react";
function DashboardEmptyState({
  t
}) {

  return (

    <div style={{

      padding: 25,

      textAlign: "center",

      color: "var(--aps-brand-600)",

      background: "var(--aps-surface)",

      borderRadius: 16,

      marginBottom: 15,

      border: "1px dashed var(--aps-bg)"

    }}>

      <div style={{
        display: "flex",
        justifyContent: "center",
        marginBottom: 10,
        color: "var(--aps-brand-500)",
      }}>
        <BarChart3 size={25} strokeWidth={1.7} aria-hidden="true" />
      </div>

      <div>
        {t("dashboard.noSales")}
      </div>

    </div>

  );
}

export default DashboardEmptyState;