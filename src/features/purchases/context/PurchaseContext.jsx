import {
  useMemo,
  useState,
} from "react";

import { usePurchaseCart } from "../../../store/usePurchaseCart";
import usePurchaseBranch from "../hooks/usePurchaseBranch";
import { useProducts } from "../../sales/hooks/useProducts";

import { PurchaseContext } from "./purchaseContext";

export function PurchaseProvider({ children }) {
  const { branchId } = usePurchaseBranch();
  const { products, productsWithStock, loadingProducts } = useProducts(branchId);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [popupOpen, setPopupOpen] = useState(false);

  const [activeTab, setActiveTab] = useState("history");

  const [showCart, setShowCart] = useState(false);

  // ==========================
  // Cart (Zustand)
  // ==========================

  const {
    cartItems,
    setCartItems,
    addToCart,
    removeFromCart,
    updateCartQuantity,
    clearCart,
  } = usePurchaseCart();

  const totalItems = cartItems.length;

  const totalQuantity = cartItems.reduce(
    (sum, item) => sum + Number(item.purchaseQuantity || 0),
    0
  );

  const value = useMemo(
    () => ({
      searchQuery,
      setSearchQuery,

      products,
      productsWithStock,
      loadingProducts,

      selectedCategory,
      setSelectedCategory,

      selectedProduct,
      setSelectedProduct,

      popupOpen,
      setPopupOpen,

      activeTab,
      setActiveTab,

      showCart,
      setShowCart,

      cartItems,
      setCartItems,

      totalItems,
      totalQuantity,

      addToCart,
      removeFromCart,
      updateCartQuantity,
      clearCart,
    }),
    [
      searchQuery,
      products,
      productsWithStock,
      loadingProducts,
      selectedCategory,
      selectedProduct,
      popupOpen,
      activeTab,
      showCart,

      cartItems,
      setCartItems,
      totalItems,
      totalQuantity,

      addToCart,
      removeFromCart,
      updateCartQuantity,
      clearCart,
    ]
  );

  return (
    <PurchaseContext.Provider value={value}>
      {children}
    </PurchaseContext.Provider>
  );
}
