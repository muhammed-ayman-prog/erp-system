import { initializeApp } from "firebase/app";

// APS_FIREBASE_EMULATOR_MODE: emulator mode is only available through the dedicated Vite mode.
const useFirebaseEmulator = import.meta.env.MODE === "emulator";
if (useFirebaseEmulator && !import.meta.env.DEV) {
  throw new Error("APS safety guard: Firebase Emulator mode is only allowed in Vite development.");
}

const firebaseConfig = {
  apiKey: "AIzaSyDu0yqIgogNxij1umCllgxJbF5AVEC3Ano",
  authDomain: "erp-system-8179a.firebaseapp.com",
  projectId: useFirebaseEmulator ? "demo-aps-staging" : "erp-system-8179a",
  storageBucket: "erp-system-8179a.firebasestorage.app",
  messagingSenderId: "26100243267",
  appId: "1:26100243267:web:a91b57a3a7f2e1f8c8edf6",
};

export const app = initializeApp(firebaseConfig);
