import { useEffect, useState } from "react";
import { collection } from "firebase/firestore";

import { db } from "../../../firebase";
import { subscribeBranchScopedCollection } from "../../../constants/branches";

export default function useInvoices({ branchId, allBranches = false, user }) {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setInvoices([]);
    setLoading(true);
    setError(null);
    if (!user || !branchId) {
      setLoading(false);
      return undefined;
    }

    return subscribeBranchScopedCollection({
      collectionRef: collection(db, "sales"),
      user,
      selectedBranch: branchId,
      orderByField: "createdAt",
      onData: (data) => {
        setInvoices(data);
        setLoading(false);
      },
      onError: (loadError) => {
        setError(loadError);
        setInvoices([]);
        setLoading(false);
      },
    });
  }, [branchId, allBranches, user]);

  return { invoices, loading, error, setInvoices };
}
