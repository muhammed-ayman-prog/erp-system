import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { db } from "../../../firebaseDb";

const sortNewestFirst = (items) =>
  items.sort((a, b) => {
    const aTime = a.createdAt?.toDate
      ? a.createdAt.toDate().getTime()
      : new Date(a.createdAt || 0).getTime();
    const bTime = b.createdAt?.toDate
      ? b.createdAt.toDate().getTime()
      : new Date(b.createdAt || 0).getTime();
    return bTime - aTime;
  });

export default function useTransferRequests(user, enabled = true) {
  const [requestState, setRequestState] = useState({
    scopeKey: null,
    requests: [],
    loading: true,
    error: null,
  });

  const branchIdsKey = Array.isArray(user?.branchIds)
    ? [...new Set(user.branchIds.filter(Boolean))].sort().join("|")
    : "";
  const scopeKey = [
    enabled ? "enabled" : "disabled",
    user?.uid || "anonymous",
    user?.role || "no-role",
    branchIdsKey,
  ].join(":");

  useEffect(() => {
    if (!enabled || !user?.uid) return undefined;

    const subscriptions = [];
    const snapshotsByQuery = new Map();
    const publish = () => {
      const unique = new Map();
      snapshotsByQuery.forEach((items) => {
        items.forEach((item) => unique.set(item.id, item));
      });
      setRequestState({
        scopeKey,
        requests: sortNewestFirst([...unique.values()]),
        loading: false,
        error: null,
      });
    };

    const subscribe = (key, q) => {
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          snapshotsByQuery.set(
            key,
            snapshot.docs.map((document) => ({
              id: document.id,
              ...document.data(),
            }))
          );
          publish();
        },
        (snapshotError) => {
          console.error(`Transfer requests subscription failed (${key}):`, snapshotError);
          setRequestState((current) => ({
            scopeKey,
            requests: current.scopeKey === scopeKey ? current.requests : [],
            loading: false,
            error: snapshotError,
          }));
        }
      );
      subscriptions.push(unsubscribe);
    };

    const requestsRef = collection(db, "transferRequests");

    if (user.role === "owner") {
      subscribe("all", query(requestsRef));
    } else {
      // Legacy requests remain visible to their original requester.
      subscribe("mine", query(requestsRef, where("requestedBy", "==", user.uid)));

      // New requests carry an explicit visibility list for authorized reviewers.
      // This query maps directly to the Firestore array-contains security rule.
      subscribe(
        "visible",
        query(requestsRef, where("visibleTo", "array-contains", user.uid))
      );

      // Read legacy requests (created before visibleTo was introduced) one branch at a time.
      // Equality queries avoid the authorization ambiguity of a multi-value `in` query.
      if (user.role === "supervisor") {
        const branchIds = [...new Set((user.branchIds || []).filter(Boolean))];
        branchIds.forEach((branchId) => {
          subscribe(
            `legacy:${branchId}`,
            query(requestsRef, where("fromBranch", "==", branchId))
          );
        });
      }
    }

    return () => subscriptions.forEach((unsubscribe) => unsubscribe());
  }, [enabled, user?.uid, user?.role, user?.branchIds, scopeKey]);

  const currentState = requestState.scopeKey === scopeKey
    ? requestState
    : {
        requests: [],
        loading: Boolean(enabled && user?.uid),
        error: null,
      };

  return currentState;
}
