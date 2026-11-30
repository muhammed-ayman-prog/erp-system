import { create } from "zustand";
import { normalizeRole } from "../utils/permissions";

let authUnsub = null;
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
        : state.user,
    })),

  initAuth: () => {
    if (authUnsub) return Promise.resolve();
    if (authInitPromise) return authInitPromise;

    // Keep Firebase Auth out of the static application entry. The loading
    // screen can render while the authentication SDK is fetched separately.
    authInitPromise = (async () => {
      try {
        const [{ onAuthStateChanged, signOut }, { auth }] = await Promise.all([
          import("firebase/auth"),
          import("../firebaseAuth"),
        ]);

        if (authUnsub) return;

        authUnsub = onAuthStateChanged(auth, async (firebaseUser) => {
          if (!firebaseUser) {
            set({
              user: null,
              loading: false,
            });
            return;
          }

          // Keep protected routes behind the auth/profile bootstrap while Firestore
          // is loaded on demand, including immediately after a successful sign-in.
          set({ loading: true });

          try {
            // Firestore is loaded only after Auth confirms a signed-in user.
            const [{ db }, { doc, getDoc }] = await Promise.all([
              import("../firebaseDb"),
              import("firebase/firestore"),
            ]);

            const userRef = doc(db, "users", firebaseUser.uid);
            const snap = await getDoc(userRef);

            if (!snap.exists()) {
              console.warn("⚠️ Ignored unknown auth user");
              await signOut(auth);
              set({
                user: null,
                loading: false,
              });
              return;
            }

            const data = snap.data();

            if (data.status === "disabled") {
              await signOut(auth);
              set({
                user: null,
                loading: false,
              });
              return;
            }

            set({
              user: {
                uid: firebaseUser.uid,
                email: data.email || "",
                name: data.name || "",
                role: normalizeRole(data.role),
                // New system
                branchIds: data.branchIds || [],
                // Temporary compatibility
                branchId: data.branchIds?.[0] || "",
                employeeAssignments: Array.isArray(data.employeeAssignments)
                  ? data.employeeAssignments
                  : [],
                employeeIds: Array.isArray(data.employeeIds) ? data.employeeIds : [],
                status: data.status || "active",
              },
              loading: false,
            });
          } catch (error) {
            console.error("Auth Error:", error);
            set({
              user: null,
              loading: false,
            });
          }
        });
      } catch (error) {
        console.error("Auth initialization error:", error);
        authInitPromise = null;
        set({
          user: null,
          loading: false,
        });
      }
    })();

    return authInitPromise;
  },

  logout: async () => {
    try {
      // This import is normally already cached after initAuth, but keeping it
      // dynamic also avoids pulling Firebase Auth into the static entry.
      const [{ signOut }, { auth }] = await Promise.all([
        import("firebase/auth"),
        import("../firebaseAuth"),
      ]);

      await signOut(auth);
      set({
        user: null,
      });
    } catch (error) {
      console.error("Logout Error:", error);
    }
  },
}));
