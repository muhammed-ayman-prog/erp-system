import { useEffect, useMemo, useState } from "react";
import { collection, getDocs } from "firebase/firestore";

import { db } from "../../../../firebaseDb";

export default function usePurchaseCatalog() {
  const [products, setProducts] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    getDocs(collection(db, "products"))
      .then((snapshot) => {
        if (active) {
          setProducts(snapshot.docs.map((productDoc) => ({
            id: productDoc.id,
            ...productDoc.data(),
          })));
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError);
      });

    return () => {
      active = false;
    };
  }, []);

  const productsMap = useMemo(
    () => products.reduce((map, product) => {
      map[product.id] = product;
      return map;
    }, {}),
    [products]
  );

  return { productsMap, error };
}
