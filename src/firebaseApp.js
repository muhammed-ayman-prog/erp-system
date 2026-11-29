import { initializeApp } from "firebase/app";

// Emulator mode is enabled only when explicitly requested in local development.
export const useEmulators =
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_EMULATORS === "true";

const firebaseConfig = {
  apiKey: "AIzaSyDu0yqIgogNxij1umCllgxJbF5AVEC3Ano",
  authDomain: "erp-system-8179a.firebaseapp.com",
  projectId: useEmulators ? "demo-erp-operations" : "erp-system-8179a",
  storageBucket: "erp-system-8179a.firebasestorage.app",
  messagingSenderId: "26100243267",
  appId: "1:26100243267:web:a91b57a3a7f2e1f8c8edf6",
};

export const app = initializeApp(firebaseConfig);

console.info(useEmulators ? "🔥 Firebase Emulator Mode Enabled" : "🔥 Firebase Production Mode");
