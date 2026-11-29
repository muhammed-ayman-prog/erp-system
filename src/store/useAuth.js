import { create } from "zustand";
import {
  onAuthStateChanged,
  signOut,
} from "firebase/auth";

import { auth } from "../firebaseAuth";
import { normalizeRole } from "../utils/permissions";

let authUnsub = null;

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

    if (authUnsub) return;

    authUnsub = onAuthStateChanged(
      auth,

      async (firebaseUser) => {

        // ❌ No user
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

          // ❌ User not found in Firestore
          if (!snap.exists()) {

            console.warn(
              "⚠️ Ignored unknown auth user"
            );

            await signOut(auth);

            set({
              user: null,
              loading: false,
            });

            return;
          }

          const data = snap.data();

          // ❌ Disabled account
          if (
            data.status ===
            "disabled"
          ) {

            await signOut(auth);

            set({
              user: null,
              loading: false,
            });

            return;
          }

          set({

            user: {

              uid:
                firebaseUser.uid,

              email:
                data.email || "",

              name:
                data.name || "",

              role:
                normalizeRole(data.role),

              // ✅ New system
              branchIds:
                data.branchIds || [],

              // ✅ TEMP compatibility
              branchId:
                data.branchIds?.[0] || "",

              employeeAssignments:
                Array.isArray(data.employeeAssignments) ? data.employeeAssignments : [],

              employeeIds:
                Array.isArray(data.employeeIds) ? data.employeeIds : [],

              status:
                data.status || "active",
            },

            loading: false,
          });

        } catch (err) {

          console.error(
            "Auth Error:",
            err
          );

          set({
            user: null,
            loading: false,
          });
        }
      }
    );
  },

  logout: async () => {

    try {

      await signOut(auth);

      set({
        user: null,
      });

    } catch (err) {

      console.error(
        "Logout Error:",
        err
      );
    }
  },
}));