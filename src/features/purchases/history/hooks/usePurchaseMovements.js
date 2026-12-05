import { useCallback, useEffect, useRef, useState } from "react";
import {
  collection,
  getDocs,
  limit,
  query,
  startAfter,
} from "firebase/firestore";

import { db } from "../../../../firebaseDb";
import { buildBranchScopedQueries } from "../../../../constants/branches";
import usePurchaseBranch from "../../hooks/usePurchaseBranch";

const PAGE_SIZE = 40;

function isPurchaseMovement(movement) {
  return movement.type === "purchase" ||
    movement.type === "undo_purchase" ||
    movement.type === "purchase_edit_increase" ||
    movement.type === "purchase_edit_decrease" ||
    (movement.type === "purchase_undo" &&
      movement.movementSource === "PURCHASE");
}

function timestampValue(value) {
  if (typeof value?.toMillis === "function") return value.toMillis();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  const parsed = value ? new Date(value).getTime() : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function usePurchaseMovements() {
  const { branchId, user } = usePurchaseBranch();
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [cursors, setCursors] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const generation = useRef(0);

  const loadPage = useCallback(async (append, priorCursors, requestGeneration) => {
    const built = buildBranchScopedQueries(
      collection(db, "stock"),
      user,
      branchId,
      { orderByField: "createdAt", direction: "desc" }
    );

    if (!built.queries.length) {
      if (generation.current === requestGeneration) {
        setMovements([]);
        setCursors([]);
        setHasMore(false);
        setLoading(false);
        setLoadingMore(false);
      }
      return;
    }

    append ? setLoadingMore(true) : setLoading(true);
    setError(null);

    try {
      const snapshots = await Promise.all(built.queries.map((baseQuery, index) => {
        const cursor = append ? priorCursors?.[index] : null;
        return getDocs(query(
          baseQuery,
          ...(cursor ? [startAfter(cursor)] : []),
          limit(PAGE_SIZE)
        ));
      }));
      if (generation.current !== requestGeneration) return;

      const candidates = [];
      snapshots.forEach((snapshot, sourceIndex) => {
        snapshot.docs.forEach((document, documentIndex) => {
          const movement = { id: document.id, ...document.data() };
          if (isPurchaseMovement(movement)) {
            candidates.push({ movement, document, sourceIndex, documentIndex });
          }
        });
      });

      candidates.sort((left, right) =>
        timestampValue(right.movement.createdAt) - timestampValue(left.movement.createdAt)
      );
      const unique = new Map();
      candidates.forEach((candidate) => {
        if (!unique.has(candidate.movement.id)) unique.set(candidate.movement.id, candidate);
      });
      const merged = [...unique.values()];
      const page = merged.slice(0, PAGE_SIZE);
      const nextCursors = [...built.queries].map((_, sourceIndex) => {
        const consumed = page.filter((entry) => entry.sourceIndex === sourceIndex);
        if (!consumed.length) {
          const hasPurchaseCandidates = candidates.some(
            (entry) => entry.sourceIndex === sourceIndex
          );
          if (!hasPurchaseCandidates) {
            const scannedDocs = snapshots[sourceIndex].docs;
            return scannedDocs[scannedDocs.length - 1] || priorCursors?.[sourceIndex] || null;
          }
          return priorCursors?.[sourceIndex] || null;
        }
        return consumed[consumed.length - 1].document;
      });

      setMovements((current) => {
        const rows = append ? [...current, ...page.map((entry) => entry.movement)] : page.map((entry) => entry.movement);
        return [...new Map(rows.map((row) => [row.id, row])).values()]
          .sort((left, right) => timestampValue(right.createdAt) - timestampValue(left.createdAt));
      });
      setCursors(nextCursors);
      setHasMore(merged.length > PAGE_SIZE || snapshots.some((snapshot) => snapshot.docs.length === PAGE_SIZE));
    } catch (loadError) {
      if (generation.current !== requestGeneration) return;
      console.error("Failed to load purchase movements", loadError);
      setError(loadError);
      if (!append) setMovements([]);
      setHasMore(false);
    } finally {
      if (generation.current === requestGeneration) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [branchId, user]);

  useEffect(() => {
    const requestGeneration = ++generation.current;
    setMovements([]);
    setCursors([]);
    setHasMore(false);
    setError(null);
    const built = buildBranchScopedQueries(
      collection(db, "stock"),
      user,
      branchId,
      { orderByField: "createdAt", direction: "desc" }
    );
    if (built.queries.length) {
      void loadPage(false, [], requestGeneration);
    } else {
      setLoading(false);
      setLoadingMore(false);
    }
    return () => {
      if (generation.current === requestGeneration) generation.current += 1;
    };
  }, [branchId, user, loadPage]);

  const loadMore = useCallback(() => {
    if (!loadingMore && hasMore) {
      void loadPage(true, cursors, generation.current);
    }
  }, [cursors, hasMore, loadingMore, loadPage]);

  return { movements, loading, loadingMore, error, hasMore, loadMore };
}
