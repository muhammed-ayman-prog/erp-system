import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { app, useEmulators } from "./firebaseApp";

export const db = getFirestore(app);

if (useEmulators) {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
