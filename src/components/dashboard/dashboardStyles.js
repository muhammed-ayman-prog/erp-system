// Layout styles are token-driven; avoid reading window dimensions at module load.
export const page = {
  width: "100%",
  maxWidth: "var(--aps-content-max-width, 1780px)",
  padding: "var(--aps-space-4, 16px)",
  marginInline: "auto",
};

export const topBar = {
  display: "flex",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: "var(--aps-space-3, 12px)",
  marginBottom: "var(--aps-space-4, 16px)",
};

export const filter = {
  display: "flex",
  gap: "var(--aps-space-3, 12px)",
  flexWrap: "wrap",
};

export const exportBtns = {
  display: "flex",
  gap: "var(--aps-space-2, 8px)",
  flexWrap: "wrap",
  width: "100%",
};

export const btn = {
  minHeight: "var(--aps-control-height-md, 42px)",
  padding: "var(--aps-space-2, 8px) var(--aps-space-3, 12px)",
  borderRadius: "var(--aps-radius-md, 12px)",
  cursor: "pointer",
  background: "var(--aps-surface)",
  border: "1px solid var(--aps-border)",
  flex: "1 1 120px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "var(--aps-space-2, 8px)",
  fontWeight: 650,
  transition: "var(--aps-motion-normal, 200ms)",
};

export const alerts = {
  padding: "var(--aps-space-3, 12px)",
  background: "var(--aps-surface)",
  borderRadius: "var(--aps-radius-lg, 16px)",
  marginBottom: "var(--aps-space-5, 20px)",
  border: "1px solid var(--aps-danger-border)",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  fontWeight: 650,
};
