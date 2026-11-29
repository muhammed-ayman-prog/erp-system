import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { app, useEmulators } from "./firebaseApp";

export const functions = getFunctions(app, "us-central1");

if (useEmulators) {
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
}
