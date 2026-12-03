import { create } from "zustand";
import { normalizeRole } from "../utils/permissions";

let authUnsub = null;
let userProfileUnsub = null;
let authInitPromise = null;

export const useAuth = create((set) => ({
  user: null,
  loading: true,

  setUser: (user) =>
    set({
      user: user ? { ...user, role: normalizeRole(user.role) } : null,
      loading: false,
    }),

  updateUser: (data) =>
    set((state) => ({
      user: state.user
        ? {
            ...state.user,
            ...data,
            role: normalizeRole(data?.role ?? state.user.role),
          }
        : null,
    })),

  initAuth: () => {
    if (authUnsub) return Promise.resolve();
    if (authInitPromise) return authInitPromise;

    // Keep Firebase Auth out of the static application entry. Firestore profile
    // subscription is created only after Auth confirms a signed-in user.
    authInitPromise = (async () => {
      try {
        const [{ onAuthStateChanged, signOut }, { auth }] = await Promise.all([
          import("firebase/auth"),
          import("../firebaseAuth"),
        ]);

        if (authUnsub) return;

        authUnsub = onAuthStateChanged(auth, async (firebaseUser) => {
          if (userProfileUnsub) {
            userProfileUnsub();
            userProfileUnsub = null;
          }

          if (!firebaseUser) {
            set({ user: null, loading: false });
            return;
          }

          set({ loading: true });

          try {
            const [{ db }, { doc, onSnapshot }] = await Promise.all([
              import("../firebaseDb"),
              import("firebase/firestore"),
            ]);

            const tokenResult = await firebaseUser.getIdTokenResult();
            const authTime = Number(tokenResult.claims?.auth_time || 0);
            const userRef = doc(db, "users", firebaseUser.uid);
            userProfileUnsub = onSnapshot(
              userRef,
              async (snap) => {
                if (!snap.exists()) {
                  console.warn("Ignored unknown auth user");
                  await signOut(auth);
                  set({ user: null, loading: false });
                  return;
                }

                const data = snap.data();
                if (data.status === "disabled") {
                  await signOut(auth);
                  set({ user: null, loading: false });
                  return;
                }

                const invalidatedAt = Number(data.passwordSessionInvalidatedAt || 0);
                if (invalidatedAt > 0 && (!authTime || authTime < invalidatedAt)) {
                  // This ID token predates the most recent password reset.
                  // It must not remain active after an admin changes credentials.
                  await signOut(auth);
                  set({ user: null, loading: false });
                  return;
                }

                set({
                  user: {
                    uid: firebaseUser.uid,
                    email: data.email || firebaseUser.email || "",
                    name: data.name || "",
                    role: normalizeRole(data.role),
                    branchIds: data.branchIds || [],
                    branchId: data.branchIds?.[0] || "",
                    employeeAssignments: Array.isArray(data.employeeAssignments)
                      ? data.employeeAssignments
                      : [],
                    employeeIds: Array.isArray(data.employeeIds) ? data.employeeIds : [],
                    status: data.status || "active",
                    passwordChangeRequired: data.passwordChangeRequired === true,
                    pendingEmail: typeof data.pendingEmail === "string" ? data.pendingEmail : "",
                  },
                  loading: false,
                });
              },
              (error) => {
                console.error("Auth profile subscription error:", error);
                set({ user: null, loading: false });
              }
            );
          } catch (error) {
            console.error("Auth profile initialization error:", error);
            set({ user: null, loading: false });
          }
        });
      } catch (error) {
        console.error("Auth initialization error:", error);
        authInitPromise = null;
        set({ user: null, loading: false });
      }
    })();

    return authInitPromise;
  },

  logout: async () => {
    try {
      const [{ signOut }, { auth }] = await Promise.all([
        import("firebase/auth"),
        import("../firebaseAuth"),
      ]);

      await signOut(auth);
      set({ user: null });
    } catch (error) {
      console.error("Logout Error:", error);
    }
  },
}));
