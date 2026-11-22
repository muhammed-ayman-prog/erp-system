import { useEffect, useState } from "react";
import { collection } from "firebase/firestore";

import { db } from "../../../firebase";
import { subscribeBranchScopedCollection } from "../../../constants/branches";

export default function useReturns({ branchId, allBranches = false, user } = {}) {
  const [returns, setReturns] = useState([]);
  const [loadingReturns, setLoadingReturns] = useState(true);
  const [returnsError, setReturnsError] = useState(null);

  useEffect(() => {
    setLoadingReturns(true);
    setReturns([]);
    setReturnsError(null);
    if (!user || !branchId) {
      setLoadingReturns(false);
      return undefined;
    }

    return subscribeBranchScopedCollection({
      collectionRef: collection(db, "returns"),
      user,
      selectedBranch: branchId,
      onData: (rows) => {
        setReturns(rows);
        setLoadingReturns(false);
      },
      onError: (error) => {
        console.error("Error loading returns:", error);
        setReturnsError(error);
        setReturns([]);
        setLoadingReturns(false);
      },
    });
  }, [branchId, allBranches, user]);

  return { returns, loadingReturns, returnsError };
}
