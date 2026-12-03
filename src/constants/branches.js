import {
  collection,
  documentId,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";

import { db } from "../firebaseDb";
import {
  getAuthorizedBranchIds,
  getBranchScope,
} from "../utils/branchAccess";

const BRANCH_ID_QUERY_SIZE = 30;
const branchNameCache = new Map();

function splitIntoChunks(values, size) {
  const chunks = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

function branchQueryForIds(branchIds) {
  return query(
    collection(db, "branches"),
    where(documentId(), "in", branchIds)
  );
}

export function buildBranchScopedQueries(
  collectionRef,
  user,
  selectedBranch,
  { orderByField, direction = "desc", constraints = [] } = {}
) {
  const scope = getBranchScope(user, selectedBranch);
  const orderConstraint = orderByField
    ? [orderBy(orderByField, direction)]
    : [];
  const addOrdering = (baseQuery) =>
    query(baseQuery, ...constraints, ...orderConstraint);

  if (scope.type === "none") {
    return { scope, queries: [] };
  }

  // Firestore Security Rules are not filters. A salesperson query must prove
  // that every returned invoice/return belongs to one of the employee records
  // linked to that login, in addition to its branch scope.
  const collectionName = String(collectionRef?.path || "").split("/").pop();
  if (user?.role === "sales" && ["sales", "returns", "exchanges"].includes(collectionName)) {
    const assignments = Array.isArray(user.employeeAssignments)
      ? user.employeeAssignments
      : [];
    const employeeIdsByBranch = user.employeeIdsByBranch && typeof user.employeeIdsByBranch === "object"
      ? user.employeeIdsByBranch
      : Object.fromEntries(assignments
          .filter((assignment) => assignment?.branchId && assignment?.employeeId)
          .map((assignment) => [assignment.branchId, [assignment.employeeId]]));
    const scopedBranchIds = scope.type === "ownerAll" ? [] : scope.branchIds;
    if (!scopedBranchIds.length) return { scope, queries: [] };

    const queries = [];
    for (const branchId of scopedBranchIds) {
      const employeeIds = [...new Set(
        (Array.isArray(employeeIdsByBranch[branchId]) ? employeeIdsByBranch[branchId] : [])
          .filter((id) => typeof id === "string" && id.trim())
      )];
      if (!employeeIds.length) continue;
      for (const employeeChunk of splitIntoChunks(employeeIds, 30)) {
        queries.push(query(
          collectionRef,
          where("branchId", "==", branchId),
          where("employeeId", "in", employeeChunk),
          ...constraints,
          ...orderConstraint
        ));
      }
    }
    return { scope, queries };
  }

  if (scope.type === "ownerAll") {
    return { scope, queries: [addOrdering(collectionRef)] };
  }

  if (scope.type === "branch") {
    return {
      scope,
      queries: [
        query(
          collectionRef,
          where("branchId", "==", scope.branchIds[0]),
          ...constraints,
          ...orderConstraint
        ),
      ],
    };
  }

  const chunks = splitIntoChunks(scope.branchIds, 30);
  return {
    scope,
    queries: chunks.map((branchIds) =>
      query(
        collectionRef,
        where("branchId", "in", branchIds),
        ...constraints,
        ...orderConstraint
      )
    ),
  };
}

function timestampValue(value) {
  if (typeof value?.toMillis === "function") return value.toMillis();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  const parsed = value ? new Date(value).getTime() : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function mergeAndSortBranchSnapshots(snapshots, orderByField, direction) {
  const byId = new Map();
  snapshots.forEach((snapshot) => {
    snapshot.docs.forEach((document) => {
      byId.set(document.id, { id: document.id, ...document.data() });
    });
  });
  const rows = [...byId.values()];
  if (orderByField) {
    const sign = direction === "asc" ? 1 : -1;
    rows.sort(
      (left, right) =>
        sign *
        (timestampValue(left[orderByField]) - timestampValue(right[orderByField]))
    );
  }
  return rows;
}

export function subscribeBranchScopedCollection({
  collectionRef,
  user,
  selectedBranch,
  orderByField,
  direction = "desc",
  constraints = [],
  onData,
  onError,
}) {
  const { queries } = buildBranchScopedQueries(
    collectionRef,
    user,
    selectedBranch,
    { orderByField, direction, constraints }
  );

  if (!queries.length) {
    onData([]);
    return () => {};
  }

  let active = true;
  const snapshots = new Map();
  const unsubscribes = [];
  const stopAll = () => {
    unsubscribes.splice(0).forEach((unsubscribe) => unsubscribe());
  };

  queries.forEach((branchQuery, index) => {
    const unsubscribe = onSnapshot(
      branchQuery,
      (snapshot) => {
        if (!active) return;
        snapshots.set(index, snapshot);
        if (snapshots.size === queries.length) {
          onData(
            mergeAndSortBranchSnapshots(
              [...snapshots.values()],
              orderByField,
              direction
            )
          );
        }
      },
      (error) => {
        if (!active) return;
        active = false;
        stopAll();
        onError?.(error);
      }
    );
    if (active) unsubscribes.push(unsubscribe);
    else unsubscribe();
  });

  return () => {
    if (!active) return;
    active = false;
    stopAll();
  };
}

export async function getBranchScopedCollection({
  collectionRef,
  user,
  selectedBranch,
  orderByField,
  direction = "desc",
  constraints = [],
}) {
  const { queries } = buildBranchScopedQueries(
    collectionRef,
    user,
    selectedBranch,
    { orderByField, direction, constraints }
  );
  const snapshots = await Promise.all(queries.map((branchQuery) => getDocs(branchQuery)));
  return mergeAndSortBranchSnapshots(snapshots, orderByField, direction);
}

export async function getBranchesForUser(user) {
  if (!user) return [];

  if (user.role === "owner") {
    const snapshot = await getDocs(collection(db, "branches"));
    return snapshot.docs.map((branchDoc) => ({
      id: branchDoc.id,
      ...branchDoc.data(),
    }));
  }

  const branchIds = getAuthorizedBranchIds(user);
  if (branchIds.length === 0) return [];

  const snapshots = await Promise.all(
    splitIntoChunks(branchIds, BRANCH_ID_QUERY_SIZE).map((ids) =>
      getDocs(branchQueryForIds(ids))
    )
  );

  const byId = new Map();
  snapshots.forEach((snapshot) => {
    snapshot.docs.forEach((branchDoc) => {
      byId.set(branchDoc.id, {
        id: branchDoc.id,
        ...branchDoc.data(),
      });
    });
  });

  return [...byId.values()];
}

export function subscribeBranches(user, onData, onError) {
  if (!user) {
    onData([]);
    return () => {};
  }

  if (user.role === "owner") {
    let active = true;
    const unsubscribe = onSnapshot(
      collection(db, "branches"),
      (snapshot) => {
        if (active) onData(snapshot.docs.map((branchDoc) => ({
          id: branchDoc.id,
          ...branchDoc.data(),
        })));
      },
      (error) => { if (active) onError?.(error); }
    );
    return () => { active = false; unsubscribe(); };
  }

  const chunks = splitIntoChunks(
    getAuthorizedBranchIds(user),
    BRANCH_ID_QUERY_SIZE
  );
  if (chunks.length === 0) {
    onData([]);
    return () => {};
  }

  const results = new Map();
  let active = true;
  const unsubscribes = [];
  const stopAll = () => unsubscribes.splice(0).forEach((unsubscribe) => unsubscribe());
  chunks.forEach((ids, index) => {
    const unsubscribe = onSnapshot(
      branchQueryForIds(ids),
      (snapshot) => {
        if (!active) return;
        results.set(index, snapshot.docs.map((branchDoc) => ({
          id: branchDoc.id,
          ...branchDoc.data(),
        })));
        const byId = new Map();
        results.forEach((branches) => branches.forEach((branch) => {
          byId.set(branch.id, branch);
        }));
        if (results.size === chunks.length) onData([...byId.values()]);
      },
      (error) => {
        if (!active) return;
        active = false;
        stopAll();
        onError?.(error);
      }
    );
    if (active) unsubscribes.push(unsubscribe);
    else unsubscribe();
  });

  return () => { if (active) { active = false; stopAll(); } };
}

function getScopeCacheKey(user) {
  if (user.role === "owner") return "owner:all";
  return `restricted:${JSON.stringify(getAuthorizedBranchIds(user).sort())}`;
}

export async function getBranchNames(user) {
  if (!user) return {};

  const cacheKey = getScopeCacheKey(user);
  if (branchNameCache.has(cacheKey)) {
    return branchNameCache.get(cacheKey);
  }

  const branches = await getBranchesForUser(user);
  const branchNames = {};

  branches.forEach((branch) => {
    branchNames[branch.id] = {
      name: branch.name || "Unknown",
      code: branch.code || "",
    };
  });

  branchNameCache.set(cacheKey, branchNames);
  return branchNames;
}
