import { getAuth, connectAuthEmulator } from "firebase/auth";
import { app, useEmulators } from "./firebaseApp";

export const auth = getAuth(app);

if (useEmulators) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}
