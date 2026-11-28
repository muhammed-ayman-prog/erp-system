import AppCard
from "../../../components/ui/AppCard";

import AppButton
from "../../../components/ui/AppButton";

export default function UsersTable({
  users,
  branches,
  roleLabels,
  t,
  isRTL,
  isMobile,
  canEditUsers,
  setEditingUser,
  toggleStatus,
}) {
  return (
    <AppCard>
      <div
        style={{
          overflowX: "auto",
          width: "100%",
        }}
      >
        <table
          style={{
            minWidth:
              isMobile
                ? "600px"
                : "700px",

            width: "100%",
            borderCollapse: "collapse",
          }}
        >
          <thead
            style={{
              background: "var(--aps-surface)",
            }}
          >
            <tr>
              <th
                style={{
                  padding: "12px",
                  textAlign:
                    isRTL
                      ? "right"
                      : "left",
                }}
              >
                {t("users.user")}
              </th>

              <th>
                {t("users.role")}
              </th>

              <th>
                {t("users.branch")}
              </th>

              <th>
                {t("common.status")}
              </th>

              <th
                style={{
                  textAlign:
                    isRTL
                      ? "left"
                      : "right",

                  paddingRight: "20px",
                }}
              >
                {t("common.actions")}
              </th>
            </tr>
          </thead>

          <tbody>
            {users.map((u) => {

              const isOwnerUser =
                u.role === "owner";

              return (
                <tr
                  key={u.id}
                  style={{
                    borderTop:
                      "1px solid var(--aps-surface-soft)",
                  }}
                >
                  <td
                    style={{
                      padding: "12px",
                    }}
                  >
                    <div
                      style={{
                        fontWeight: "600",
                      }}
                    >
                      {u.name}
                    </div>

                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--aps-text-secondary)",
                      }}
                    >
                      {u.email}
                    </div>
                  </td>

                  <td>
                    {roleLabels[u.role]}
                  </td>

                  <td>
                    {u.branchIds?.length
                      ? u.branchIds
                          .map(
                            (id) =>
                              branches.find(
                                (b) =>
                                  b.id === id
                              )?.name
                          )
                          .filter(Boolean)
                          .join(", ")

                      : "-"}
                  </td>

                  <td
                    style={{
                      textAlign:
                        "center",
                    }}
                  >
                    <span
                      style={{
                        padding:
                          "6px 10px",

                        borderRadius:
                          "999px",

                        fontSize:
                          "12px",

                        textAlign:
                          "center",

                        background:
                          u.status ===
                          "active"
                            ? "var(--aps-surface-soft)"
                            : "var(--aps-surface)",
                      }}
                    >
                      {(u.status ||
                        "active") ===
                      "active"
                        ? t(
                            "common.active"
                          )
                        : t(
                            "common.disabled"
                          )}
                    </span>
                  </td>

                  <td
                    style={{
                      textAlign:
                        isRTL
                          ? "left"
                          : "right",

                      paddingRight:
                        "20px",
                    }}
                  >
                    <div
                      style={{
                        display:
                          "flex",

                        flexDirection:
                          isMobile
                            ? "column"
                            : "row",

                        justifyContent:
                          isMobile
                            ? "stretch"
                            : "flex-end",

                        flexWrap:
                          "wrap",

                        gap: "8px",
                      }}
                    >
                      {canEditUsers && (
                          <AppButton
                            style={{
                              width:
                                isMobile
                                  ? "100%"
                                  : "auto",
                            }}
                            onClick={() =>
                              setEditingUser(
                                u
                              )
                            }
                          >
                            {t(
                              "common.edit"
                            )}
                          </AppButton>
                        )}

                      {canEditUsers &&
                        !isOwnerUser && (
                        <AppButton
                          variant={
                            u.status === "active"
                              ? "danger"
                              : "secondary"
                          }
                          style={{
                            width:
                              isMobile
                                ? "100%"
                                : "auto"
                          }}
                          onClick={() =>
                            toggleStatus(u)
                          }
                        >
                          {u.status === "active"
                            ? t("common.disable")
                            : t("common.activate")}
                        </AppButton>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AppCard>
  );
}