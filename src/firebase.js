import { initializeApp } from "firebase/app";

import {
  getAuth,
  connectAuthEmulator,
} from "firebase/auth";

import {
  getFirestore,
  connectFirestoreEmulator,
} from "firebase/firestore";

import {
  getFunctions,
  connectFunctionsEmulator,
} from "firebase/functions";

// Emulator is enabled only when explicitly requested in local development

const useEmulators =
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_EMULATORS === "true";

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDu0yqIgogNxij1umCllgxJbF5AVEC3Ano",
  authDomain: "erp-system-8179a.firebaseapp.com",
  projectId: useEmulators
    ? "demo-erp-operations"
    : "erp-system-8179a",
  storageBucket: "erp-system-8179a.firebasestorage.app",
  messagingSenderId: "26100243267",
  appId: "1:26100243267:web:a91b57a3a7f2e1f8c8edf6",
};

const app = initializeApp(firebaseConfig);

// Firebase Services
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app, "us-central1");

// Connect to local emulators when explicitly enabled
if (useEmulators) {
  connectAuthEmulator(
    auth,
    "http://127.0.0.1:9099",
    { disableWarnings: true }
  );

  connectFirestoreEmulator(
    db,
    "127.0.0.1",
    8080
  );

  connectFunctionsEmulator(
    functions,
    "127.0.0.1",
    5001
  );

  console.info("🔥 Firebase Emulator Mode Enabled");
} else {
  console.info("🔥 Firebase Production Mode");
}

export { auth, db, functions };