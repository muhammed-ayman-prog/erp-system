export const getRoleLabels = (t) => ({
  admin: t("roles.owner"),
  manager: t("roles.manager"),
  seller: t("roles.seller"),
  owner:
    t("roles.owner"),

  supervisor:
    t("roles.supervisor"),

  branch_manager:
    t("roles.branchManager"),

  assistant_manager:
    t("roles.assistantManager"),

  sales:
    t("roles.sales"),
});

const ROLE_TRANSLATION_KEYS = {
  owner: "roles.owner",
  admin: "roles.owner",
  manager: "roles.manager",
  branch_manager: "roles.branchManager",
  branchmanager: "roles.branchManager",
  assistant_manager: "roles.assistantManager",
  assistantmanager: "roles.assistantManager",
  supervisor: "roles.supervisor",
  seller: "roles.seller",
  sales: "roles.sales",
};

/** Translate known persisted role codes while preserving custom role labels. */
export const localizeRole = (role, t) => {
  if (!role) return "—";
  const normalized = String(role).trim().toLowerCase().replace(/[\s-]+/g, "_");
  const key = ROLE_TRANSLATION_KEYS[normalized];
  return key ? t(key) : role;
};
