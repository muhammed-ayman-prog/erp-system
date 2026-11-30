import {
  collection,
  getDocs,
} from "firebase/firestore";

import {
  httpsCallable,
} from "firebase/functions";

import { db } from "../../../firebaseDb";
import { functions } from "../../../firebaseFunctions";
import { sortUsersByCreationDate } from "../utils/userCreationSort";

// ======================
// GET USERS
// ======================

export const getUsersService = async () => {
  const snap = await getDocs(
    collection(db, "users")
  );

  const users = snap.docs.map((doc) => {
    const data = doc.data();

    return {
      id: doc.id,
      ...data,
      status: data.status || "active",
    };
  });

  // Firestore getDocs() does not guarantee collection order.
  // Sort locally to avoid requiring a composite index and keep legacy
  // records without createdAt visible at the end of the list.
  return sortUsersByCreationDate(users);
};

// ======================
// GET BRANCHES
// ======================

export const getBranchesService = async () => {
  const snap = await getDocs(
    collection(db, "branches")
  );

  return snap.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
};

// ======================
// CREATE USER
// ======================

export const createUserService = async (
  payload
) => {
  const fn = httpsCallable(
    functions,
    "createUser"
  );

  return await fn(payload);
};

// ======================
// UPDATE USER
// ======================

export const updateUserService = async (
  payload
) => {
  const fn = httpsCallable(
    functions,
    "updateUser"
  );

  return await fn(payload);
};

// ======================
// TOGGLE STATUS
// ======================

export const toggleUserStatusService =
  async (uid) => {
    const fn = httpsCallable(
      functions,
      "toggleUserStatus"
    );

    return await fn({ uid });
  };
  export const deleteUserService = async (
  uid
) => {
  const fn = httpsCallable(
    functions,
    "deleteUser"
  );

  return await fn({ uid });
};