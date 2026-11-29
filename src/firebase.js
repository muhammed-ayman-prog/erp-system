// Backward-compatible Firebase service exports.
// Prefer importing from firebaseAuth/firebaseDb/firebaseFunctions directly
// so each service can remain in the smallest possible application chunk.
export { auth } from "./firebaseAuth";
export { db } from "./firebaseDb";
export { functions } from "./firebaseFunctions";
