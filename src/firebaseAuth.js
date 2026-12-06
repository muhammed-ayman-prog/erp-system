import { connectAuthEmulator, getAuth } from "firebase/auth";
import { app } from "./firebaseApp";

export const auth = getAuth(app);

if (import.meta.env.MODE === "emulator") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", {
    disableWarnings: true,
  });
}