import { useEffect, useMemo, useState } from "react";

import {
  collection,
  getDocs,
  onSnapshot,
} from "firebase/firestore";

import { db } from "../../../firebaseDb";
import { useAuth } from "../../../store/useAuth";
import { getBranchesForUser, subscribeBranchScopedCollection } from "../../../constants/branches";
import { getEffectiveBranchId } from "../../../utils/branchAccess";
import { isArchivedProduct } from "../../../utils/pricingVisibility";

const EMPTY_COSTS = Object.freeze({});
const EMPTY_INVENTORY_MAP = Object.freeze({});
export function useProducts(selectedBranch) {
  const { user } = useAuth();
  const effectiveBranch = getEffectiveBranchId(user, selectedBranch);
  const [products, setProducts] = useState([]);
  const [productCostsState, setProductCostsState] = useState({
    ownerUid: null,
    costs: EMPTY_COSTS,
  });
  // Never expose cached owner-only costs when another account/role is active.
  const productCosts = user?.role === "owner" && productCostsState.ownerUid === user?.uid
    ? productCostsState.costs
    : EMPTY_COSTS;
  const productsWithAuthorizedCosts = useMemo(() => products.map((product) => {
    if (user?.role !== "owner") return product;
    const cost = productCosts[product.id];
    return cost ? { ...product, ...cost } : product;
  }), [products, productCosts, user?.role]);
  const productsMap = useMemo(() => {
    return productsWithAuthorizedCosts.reduce((acc, product) => {
      acc[product.id] = product;
      return acc;
    }, {});
  }, [productsWithAuthorizedCosts]);
  const [loadingProducts, setLoadingProducts] =
    useState(true);

  const [inventoryState, setInventoryState] = useState({ scope: "", map: {} });
  const inventoryMap = inventoryState.scope === effectiveBranch
    ? inventoryState.map
    : EMPTY_INVENTORY_MAP;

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
  if (user?.role !== "owner" || !user?.uid) return undefined;

  const ownerUid = user.uid;
  const unsubscribe = onSnapshot(
    collection(db, "productCosts"),
    (snapshot) => {
      const nextCosts = {};
      snapshot.docs.forEach((costDoc) => {
        nextCosts[costDoc.id] = costDoc.data() || {};
      });
      setProductCostsState({ ownerUid, costs: nextCosts });
    },
    (error) => {
      console.error("Unable to load protected product costs", error);
      setProductCostsState({ ownerUid, costs: EMPTY_COSTS });
    }
  );
  return () => unsubscribe();
}, [user?.role, user?.uid]);

useEffect(() => {

  const unsub = onSnapshot(

    collection(db, "products"),

    (snapshot) => {

      const data = snapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((product) => !isArchivedProduct(product));

      setProducts(data);

      setLoadingProducts(false);
    }

  );

  return () => unsub();

}, []);

  // 🔥 Inventory
  useEffect(() => {
    let active = true;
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
        setInventoryState({ scope: effectiveBranch, map });
      },
      onError: (error) => {
        if (!active) return;
        console.error("Inventory listener failed while loading products", error);
        setInventoryState({ scope: effectiveBranch, map: {} });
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
    products: productsWithAuthorizedCosts,
    productsMap,
    productsWithStock,
    loadingProducts,
    inventoryMap,
    branches,
    pricing
  };
}
