import { connectFunctionsEmulator, getFunctions } from "firebase/functions";
import { app } from "./firebaseApp";

export const functions = getFunctions(app, "us-central1");

if (import.meta.env.MODE === "emulator") {
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
}