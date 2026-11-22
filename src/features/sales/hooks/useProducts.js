import { useEffect, useMemo, useState } from "react";

import {
  collection,
  getDocs,
  onSnapshot,
} from "firebase/firestore";

import { db } from "../../../firebase";
import { useAuth } from "../../../store/useAuth";
import { getBranchesForUser, subscribeBranchScopedCollection } from "../../../constants/branches";
import { getEffectiveBranchId } from "../../../utils/branchAccess";
export function useProducts(selectedBranch) {
  const { user } = useAuth();
  const effectiveBranch = getEffectiveBranchId(user, selectedBranch);
  const [products, setProducts] = useState([]);
  const productsMap = useMemo(() => {

  return products.reduce((acc, product) => {

    acc[product.id] = product;

    return acc;

  }, {});

}, [products]);
  const [loadingProducts, setLoadingProducts] =
    useState(true);

  const [inventoryMap, setInventoryMap] =
    useState({});

  const [branches, setBranches] = useState([]);

  const [pricing, setPricing] = useState([]);

  // 🔥 Pricing
  useEffect(() => {

    const fetchPricing = async () => {

      const snap = await getDocs(
        collection(db, "pricing")
      );

      const data = snap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setPricing(data);
    };

    fetchPricing();

  }, []);

 // 🔥 Products Realtime
useEffect(() => {

  const unsub = onSnapshot(

    collection(db, "products"),

    (snapshot) => {

      const data = snapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter(product => !product.isArchived);

      setProducts(data);

      setLoadingProducts(false);
    }

  );

  return () => unsub();

}, []);

  // 🔥 Inventory
  useEffect(() => {
    let active = true;
    setInventoryMap({});
    if (!user || !effectiveBranch) return undefined;

    const unsubscribe = subscribeBranchScopedCollection({
      collectionRef: collection(db, "inventory"),
      user,
      selectedBranch: effectiveBranch,
      onData: (rows) => {
        if (!active) return;
        const map = {};
        rows.forEach((data) => {
          if (!data.productId) return;
          map[data.productId] = (map[data.productId] || 0) + Number(data.quantity || 0);
        });
        setInventoryMap(map);
      },
      onError: (error) => {
        if (!active) return;
        console.error("Inventory listener failed while loading products", error);
        setInventoryMap({});
      },
    });
    return () => { active = false; unsubscribe(); };

  }, [effectiveBranch, user]);

  // 🔥 Branches
  useEffect(() => {

    const fetchBranches = async () => {

      const data = await getBranchesForUser(user);
      setBranches(data);
    };

    fetchBranches().catch((error) => {
      console.error("Sales: failed to load authorized branches", {
        uid: user?.uid,
        role: user?.role,
        error,
      });
      setBranches([]);
    });

  }, [user]);

  // 🔥 Memoized products
  const productsWithStock = useMemo(() => {

  return Object.keys(productsMap).map((id) => ({

    ...productsMap[id],

    quantity:
      inventoryMap[id] || 0

  }));

}, [
  productsMap,
  inventoryMap
]);

  return {
    products,
    productsMap,
    productsWithStock,
    loadingProducts,
    inventoryMap,
    branches,
    pricing
  };
}
