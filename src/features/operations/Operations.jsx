import { formatInteger } from "../../utils/numberFormat";
  import AsyncActionButton from "../../components/ui/AsyncActionButton";
import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
  import { db } from "../../firebaseDb";
  import {
    addDoc,
    collection,
    setDoc,
    getDocs,
    getDoc,
    doc,
    runTransaction,
    query,
    where,
    orderBy,
    limit,
    serverTimestamp,
    updateDoc,
    writeBatch,
  } from "firebase/firestore";
import { localizedConfirm } from "../../utils/localizedDialogs";
  import { Toaster } from "react-hot-toast";
  import toast from "../../utils/localizedToast";
  import { useTranslate } from "../../useTranslate";
  import ProductsManagement from
  "./components/ProductsManagement";
  import AddProductSection from
  "./components/AddProductSection";
  import LogsSection from
  "./components/LogsSection";
  import ArchivedProducts from
  "./components/ArchivedProducts";
  import EditProductModal from
  "./components/EditProductModal";
  import ProductHistoryModal from
  "./components/ProductHistoryModal";
  import { useAuth } from "../../store/useAuth";
  import logAction from "../../utils/logAction";
  import normalizeLog from "../../utils/logs/normalizeLog";
  import { LOG_ACTIONS }
  from "../../constants/logActions";

  import { LOG_MODULES }
  from "../../constants/logModules";
import { getBusinessDateKey, getRecordBusinessDate, normalizeBusinessDateKey } from "../../utils/businessDay";
import {
  CUSTOM_PRODUCT_CATEGORY_OPTION,
  CUSTOM_READY_PRODUCT_TYPE_OPTION,
  getCustomProductCategories,
  normalizeCustomProductCategory,
} from "../../utils/productCategories";
import AppCard from "../../components/ui/AppCard";
import AppInput from "../../components/ui/AppInput";
import AppSelect from "../../components/ui/AppSelect";
import AppButton from "../../components/ui/AppButton";
import { theme } from "../../theme";
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarDays,
  Boxes,
  Package,
  PackagePlus,
  Pencil,
  RotateCcw,
  Save,
  Scale,
  Settings2,
} from "lucide-react";
import useTransferRequests from "./hooks/useTransferRequests";
import TransferRequestsPanel from "./components/TransferRequestsPanel";
import {
  approveTransferRequest,
  createTransferRequest,
  executeOwnerTransfer,
  getTransferBranches,
  getTransferErrorMessage,
  rejectTransferRequest,
} from "./services/transferRequestsService";
  const BRANCH_KEY_MAP = {
    "Abbas Akkad 1": "abbasAkkad1",
    "Abbas Akkad 2": "abbasAkkad2",
    "Abbas Akkad 3": "abbasAkkad3",
    "El Rehab": "elRehab",
    "Madinty": "madinty",
    "El Obour": "elObour",
    "City Stars": "cityStars",
    "City Stars 2": "cityStars2",
  };

  const BRANCH_ORDER = [
    "abbasAkkad1",
    "abbasAkkad2",
    "abbasAkkad3",
    "elRehab",
    "madinty",
    "elObour",
    "cityStars",
    "cityStars2",
  ];

  const EMPTY_ACTIVITY_ITEMS = [];

  const COLORS = {
    primary: "#3b82f6",
    success: "#10b981",
    danger: "#ef4444",
    warning: "#f59e0b",
    dark: "#111827",
    gray: "#f3f4f6"
  };

  const getLocalDateKey = (date = new Date()) => getBusinessDateKey(date);

  const getActivityDateKey = (item) => {
    if (item?.actionType === "transfer") {
      const transferDate = normalizeBusinessDateKey(item.transferDate);
      if (transferDate) return transferDate;
    }
    return getRecordBusinessDate(item, ["createdAt"]);
  };

  const getCreatedAtDateKey = (item) => getRecordBusinessDate(item, ["createdAt"]);

  export default function Operations() {
    const { user } = useAuth();
    const [searchParams] = useSearchParams();
    const transferRequestId = searchParams.get("transferRequest") || "";
    const isOwner = user?.role === "owner";
    const canUseTransfer = ["owner", "supervisor", "branch_manager"].includes(user?.role);
    const { requests: transferRequests, loading: transferRequestsLoading } = useTransferRequests(user);
    const [requestActionLoadingId, setRequestActionLoadingId] = useState(null);
    const [selectedActivity, setSelectedActivity] = useState(null);
    const { t, tt, lang } = useTranslate();
    const [products, setProducts] = useState([]);
    const [activeAction, setActiveAction] = useState(null);
    const [transferLoading, setTransferLoading] = useState(false);

    useEffect(() => {
      if (transferRequestId) setActiveAction("transfer");
    }, [transferRequestId]);
    const [adjustLoading, setAdjustLoading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingProduct, setEditingProduct] =
    useState(null);

    const [editProductData, setEditProductData] =
    useState(null);
    const [editData, setEditData] = useState(null);


    const [branches, setBranches] = useState([]);
    const [fromBranch, setFromBranch] = useState("");
    const [toBranch, setToBranch] = useState("");
    const [productId, setProductId] = useState("");
    const [availableQty, setAvailableQty] = useState(0);
    const [transferDate, setTransferDate] = useState(() => getLocalDateKey());

    const [adjustBranch, setAdjustBranch] = useState("");
    const [adjustProduct, setAdjustProduct] = useState("");
    const [adjustType, setAdjustType] = useState("increase"); // increase / decrease
    const [adjustQty, setAdjustQty] = useState("");
    const [adjustReason, setAdjustReason] = useState("");
    const [adjustments, setAdjustments] = useState([]);
    const visibleAdjustments = isOwner ? adjustments : EMPTY_ACTIVITY_ITEMS;
    const [newProductName, setNewProductName] = useState("");
    const [newProductType, setNewProductType] = useState("");
    const [newProductCategory, setNewProductCategory] = useState("");
    const [newCustomCategoryName, setNewCustomCategoryName] = useState("");
    const [newOilCategory, setNewOilCategory] = useState("");
    const [newProductSubCategory, setNewProductSubCategory] = useState("");
    const [newPricingTier, setNewPricingTier] = useState("");
    const [newProductCost, setNewProductCost] = useState("");
    const [newProductPrice, setNewProductPrice] = useState("");
    const [createLoading, setCreateLoading] = useState(false);
    const customProductCategories = useMemo(
      () => getCustomProductCategories(products, lang === "ar" ? "ar" : "en"),
      [products, lang]
    );
    const [adjustAvailableQty, setAdjustAvailableQty] = useState(0);
    const [productsAccordionOpen, setProductsAccordionOpen] =
    useState(false);
    const [openGroups, setOpenGroups] =
    useState({});
    const [openContainerGroups, setOpenContainerGroups] =
    useState({});
    const [openOilGroups, setOpenOilGroups] =
  useState({});
    const [productLogs, setProductLogs] = useState([]);
    const [archivedProducts, setArchivedProducts] = useState([]);
  const [logSearch, setLogSearch] = useState("");
  const [logFilter, setLogFilter] = useState("");
  const [activeLogTab, setActiveLogTab] =
  useState("activity");
  const [selectedProductHistory,
  setSelectedProductHistory] =
  useState(null);

  const [productHistory,
  setProductHistory] =
  useState([]);
    useEffect(() => {
      const fetchQty = async () => {
        if (!fromBranch || !productId) {
          setAvailableQty(0);
          return;
        }

        try {
          const ref = doc(db, "inventory", `${fromBranch}_${productId}`);
          const docSnap = await getDoc(ref);

          if (docSnap.exists()) {
            setAvailableQty(docSnap.data().quantity || 0);
          } else {
            setAvailableQty(0);
          }

        } catch (err) {
          console.error(err);
        }
      };

      fetchQty();
    }, [fromBranch, productId]);
    useEffect(() => {
      const fetchAdjustQty = async () => {
        if (!adjustBranch || !adjustProduct) {
          setAdjustAvailableQty(0);
          return;
        }

        try {
          const ref = doc(db, "inventory", `${adjustBranch}_${adjustProduct}`);
          const snap = await getDoc(ref);

          if (snap.exists()) {
            setAdjustAvailableQty(snap.data().quantity || 0);
          } else {
            setAdjustAvailableQty(0);
          }

        } catch (err) {
          console.error(err);
        }
      };

      fetchAdjustQty();
    }, [adjustBranch, adjustProduct]);
    const [qty, setQty] = useState("");
    const [transfers, setTransfers] = useState([]);
    // Derive this only after the transfers state has been initialized.
    const visibleTransfers = isOwner ? transfers : EMPTY_ACTIVITY_ITEMS;
    useEffect(() => {
      if (!isOwner) return;
      const fetchTransfers = async () => {
        try {
          const snapshot = await getDocs(
            query(collection(db, "transfers"))
          );

          const data = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));

          // 🔥 sort هنا
          data.sort((a, b) => {
            const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
            const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
            return dateB - dateA;
          });

          setTransfers(data);
        } catch (err) {
          console.error(err);
        }
      };

      fetchTransfers();
    }, [isOwner]);
    useEffect(() => {
      if (!isOwner) return;
      const fetchAdjustments = async () => {
        try {
          const snapshot = await getDocs(collection(db, "adjustments"));

          const data = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));

          setAdjustments(data);
        } catch (err) {
          console.error(err);
        }
      };

      fetchAdjustments();
    }, [isOwner]);

    useEffect(() => {
  const fetchBranches = async () => {
    try {
      const data =
        await getTransferBranches();

      setBranches(data);
    } catch (error) {
      console.error(
        "Failed to fetch branches:",
        error
      );
    }
  };

  fetchBranches();
}, []);
    useEffect(() => {
      let isActive = true;

      const fetchProducts = async () => {
        try {
          // Product documents are readable by all signed-in users, but the
          // protected productCosts collection is owner-only. Never request
          // that collection for branch staff or supervisors.
          const [snapshot, protectedCostsSnapshot] = await Promise.all([
            getDocs(collection(db, "products")),
            isOwner
              ? getDocs(collection(db, "productCosts"))
              : Promise.resolve(null),
          ]);

          const protectedCostsById = new Map();
          protectedCostsSnapshot?.docs.forEach((costDoc) => {
            protectedCostsById.set(costDoc.id, costDoc.data() || {});
          });

          const data = snapshot.docs.map((productDoc) => {
            const product = {
              id: productDoc.id,
              ...productDoc.data(),
            };

            if (!isOwner) return product;

            const protectedCost = protectedCostsById.get(productDoc.id);
            if (!protectedCost) return product;

            // Merge only the private cost fields needed by the owner editor.
            // Do not copy migration metadata into the public product model.
            if (Object.prototype.hasOwnProperty.call(protectedCost, "cost")) {
              product.cost = protectedCost.cost;
            }
            if (Object.prototype.hasOwnProperty.call(protectedCost, "costPrice")) {
              product.costPrice = protectedCost.costPrice;
            }

            return product;
          });

          if (!isActive) return;

          const isArchivedProduct = (product) => product.isArchived === true || product.archived === true || String(product.status || "").trim().toLowerCase() === "archived";
          setProducts(data.filter((product) => !isArchivedProduct(product)));
          setArchivedProducts(data.filter(isArchivedProduct));
        } catch (error) {
          console.error("Failed to fetch products and protected costs:", error);
        }
      };

      fetchProducts();
      return () => {
        isActive = false;
      };
    }, [isOwner]);
    useEffect(() => {
    if (!isOwner) return;
    const fetchProductLogs = async () => {

      try {

        const q = query(
          collection(db, "productLogs")
        );

        const snapshot = await getDocs(q);

        const data = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        data.sort((a, b) => {

          const dateA =
            a.createdAt?.toDate
              ? a.createdAt.toDate()
              : new Date(a.createdAt);

          const dateB =
            b.createdAt?.toDate
              ? b.createdAt.toDate()
              : new Date(b.createdAt);

          return dateB - dateA;

        });

        setProductLogs(data);

      } catch (err) {

        console.error(err);

      }

    };

    fetchProductLogs();

  }, [isOwner]);
    useEffect(() => {
      setQty("");
    }, [productId, fromBranch]);
    const [search, setSearch] = useState("");
    const [productSearch, setProductSearch] =
    useState("");
    const [filterBranch, setFilterBranch] = useState("");
    const [activityTypeFilter, setActivityTypeFilter] = useState("all");
    const [activityDateFrom, setActivityDateFrom] = useState("");
    const [activityDateTo, setActivityDateTo] = useState("");
    const [activityBackdatedOnly, setActivityBackdatedOnly] = useState(false);
    useEffect(() => {
      if (!search) setFilterBranch("");
    }, [search]);
    useEffect(() => {
      setFilterBranch("");
    }, [fromBranch, toBranch]);


    // Transfer execution is handled by trusted Cloud Functions.
    // Requests never change stock; only Owner transfers execute immediately.
    const handleTransfer = async () => {
      if (!fromBranch || !toBranch || !productId || Number(qty) <= 0) {
        toast.error(t("common.error"));
        return;
      }

      if (fromBranch === toBranch) {
        toast.error(t("operations.sameBranch"));
        return;
      }

      if (!canUseTransfer) return;

      setTransferLoading(true);
      try {
        const payload = {
          fromBranch,
          toBranch,
          productId,
          qty: Number(qty),
          transferDate,
        };

        if (isOwner) {
          const result = await executeOwnerTransfer(payload);
          setTransfers((prev) => [
            {
              id: result.targetId,
              ...payload,
              user: user?.name || "unknown",
              createdAt: new Date(),
              transferDate,
              businessDate: transferDate,
              reversed: false,
            },
            ...prev,
          ]);
          toast.success(t("operations.transferSuccess"));
        } else {
          await createTransferRequest(payload);
          toast.success(t("operations.transferRequestSuccess"));
        }

        setFromBranch("");
        setToBranch("");
        setProductId("");
        setQty("");
        setTransferDate(getLocalDateKey());
      } catch (err) {
        console.error("Transfer operation failed:", err);
        toast.error(getTransferErrorMessage(err, t));
      } finally {
        setTransferLoading(false);
      }
    };

    const handleApproveTransferRequest = async (request) => {
      setRequestActionLoadingId(request.id);
      try {
        const result = await approveTransferRequest(request.id);
        if (isOwner && result?.targetId) {
          setTransfers((prev) => [
            {
              id: result.targetId,
              fromBranch: request.fromBranch,
              toBranch: request.toBranch,
              productId: request.productId,
              qty: Number(request.qty),
              user: request.requestedByName || "unknown",
              userId: request.requestedBy,
              createdAt: new Date(),
              transferDate: request.transferDate,
              businessDate: request.businessDate || request.transferDate,
              reversed: false,
            },
            ...prev,
          ]);
        }
        toast.success(t("operations.transferRequestApproved"));
      } catch (err) {
        console.error("Approve transfer request failed:", err);
        toast.error(getTransferErrorMessage(err, t));
      } finally {
        setRequestActionLoadingId(null);
      }
    };

    const handleRejectTransferRequest = async (request) => {
      setRequestActionLoadingId(request.id);
      try {
        await rejectTransferRequest(request.id);
        toast.success(t("operations.transferRequestRejected"));
      } catch (err) {
        console.error("Reject transfer request failed:", err);
        toast.error(getTransferErrorMessage(err, t));
      } finally {
        setRequestActionLoadingId(null);
      }
    };




    const productMap = useMemo(
      () => Object.fromEntries(products.map(p => [p.id, p.name])),
      [products]
    );
    const branchMap = useMemo(
      () => Object.fromEntries(branches.map(b => [b.id, b.name])),
      [branches]
    );

    const getBranchName = (id) => {
      if (!id) return "";

      const name = branchMap[id] || id;
      const key = BRANCH_KEY_MAP[name];

      return key ? t(`branches.${key}`) : name;
    };
    const getLogBranchData = (branchId) => ({
    branchId,
    branchName: getBranchName(branchId)
  });

    const allActivities = useMemo(() => {
      const combined = [
        ...visibleTransfers.map((transfer) => ({ ...transfer, actionType: "transfer" })),
        ...visibleAdjustments.map((adjustment) => ({ ...adjustment, actionType: "adjust" })),
      ];

      return combined.sort((a, b) => {
        const dateA = getActivityDateKey(a);
        const dateB = getActivityDateKey(b);
        if (dateA !== dateB) return dateB.localeCompare(dateA);

        const createdA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : new Date(a.createdAt || 0).getTime();
        const createdB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : new Date(b.createdAt || 0).getTime();
        return createdB - createdA;
      });
    }, [visibleTransfers, visibleAdjustments]);

    const filteredActivities = allActivities.filter((item) => {
      const productName = String(productMap[item.productId] || item.productId || "").toLowerCase();
      const fromName = getBranchName(item.fromBranch).toLowerCase();
      const toName = getBranchName(item.toBranch).toLowerCase();
      const singleBranchName = getBranchName(item.branchId).toLowerCase();
      const userName = String(item.user || item.userName || "").toLowerCase();
      const searchValue = search.toLowerCase().trim();
      const searchableValues = [
        productName,
        fromName,
        toName,
        singleBranchName,
        userName,
        String(item.id || "").toLowerCase(),
      ];
      const matchesSearch = !searchValue || searchableValues.some((value) => value.includes(searchValue));

      const matchesBranch = !filterBranch ||
        item.fromBranch === filterBranch ||
        item.toBranch === filterBranch ||
        item.branchId === filterBranch;

      const matchesType = activityTypeFilter === "all" ||
        (activityTypeFilter === "transfers" && item.actionType === "transfer") ||
        (activityTypeFilter === "adjustments" && item.actionType === "adjust");

      const activityDate = getActivityDateKey(item);
      const matchesFromDate = !activityDateFrom || (activityDate && activityDate >= activityDateFrom);
      const matchesToDate = !activityDateTo || (activityDate && activityDate <= activityDateTo);
      const createdDate = getCreatedAtDateKey(item);
      const isBackdated = item.actionType === "transfer" && !!activityDate && !!createdDate && activityDate < createdDate;
      const matchesBackdated = !activityBackdatedOnly || isBackdated;

      return matchesSearch && matchesBranch && matchesType && matchesFromDate && matchesToDate && matchesBackdated;
    });
    const filteredProducts = useMemo(() => {

    return products
      .filter(
        product =>
          product.name
            ?.toLowerCase()
            .includes(
              (productSearch || "")
                .toLowerCase()
            )
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name)
      );

  }, [products, productSearch]);
    const handleUndo = async () => {
      if (!isOwner) return;
      if (!selectedActivity) return;

      const oldData = selectedActivity;

      // 🔥 ADD HERE
      if (oldData.reversed) {
        toast.error(t("operations.alreadyReversed"));
        return;
      }

      try {
        if (oldData.actionType === "transfer") {
          const amount = Number(oldData.qty);

          const fromRef = doc(db, "inventory", `${oldData.fromBranch}_${oldData.productId}`);
          const toRef = doc(db, "inventory", `${oldData.toBranch}_${oldData.productId}`);

          await runTransaction(db, async (t) => {
            const fromSnap = await t.get(fromRef);
            const toSnap = await t.get(toRef);

            const fromQty = fromSnap.exists() ? fromSnap.data().quantity || 0 : 0;
            const toQty = toSnap.exists() ? toSnap.data().quantity || 0 : 0;

            t.set(fromRef, { quantity: fromQty + amount }, { merge: true });
            if (toQty - amount < 0) {
              throw new Error(
  t("operations.invalidInventoryState")
);
            }

            t.set(toRef, { quantity: toQty - amount }, { merge: true });
          });
        }

        if (oldData.actionType === "adjust") {
          const { branchId, productId, qty, adjustType } = oldData;

          const ref = doc(db, "inventory", `${branchId}_${productId}`);

          await runTransaction(db, async (t) => {
            const snap = await t.get(ref);
            const currentQty = snap.exists() ? snap.data().quantity || 0 : 0;

            let newQty =
              adjustType === "increase"
                ? currentQty - qty
                : currentQty + qty;

            if (newQty < 0) {
              throw new Error(
  t("operations.invalidInventoryState")
);
            }

            t.set(ref, { quantity: newQty }, { merge: true });
          });
          await logAction({
  action: LOG_ACTIONS.UNDO_ADJUSTMENT,
  module: LOG_MODULES.INVENTORY,
  entityType: "product",

  performedBy: user?.uid || "",
  performedByName: user?.name || "unknown",

  targetId: oldData.productId,

  targetName:
    productMap[oldData.productId] ||
    oldData.productId,

  ...getLogBranchData(oldData.branchId),

  details: {
    adjustmentId: oldData.id,
    qty: oldData.qty
  }
});
        }
        // 🔥 بدل delete → mark reversed
        const collectionName =
          oldData.actionType === "transfer"
            ? "transfers"
            : "adjustments";

        await updateDoc(doc(db, collectionName, oldData.id), {
          reversed: true,
          reversedAt: serverTimestamp(),
          reversedBusinessDate: getBusinessDateKey(new Date()),
          reversedBy: user?.uid || "",
          reversedByName: user?.name || user?.displayName || user?.email || "unknown",
        });
        if (collectionName === "transfers") {
        await logAction({
    action: LOG_ACTIONS.UNDO_TRANSFER,
    module: LOG_MODULES.INVENTORY,
    entityType: "product",

    performedBy: user?.uid || "",
    performedByName: user?.name || "unknown",

    targetId: oldData.productId,
    targetName:
      productMap[oldData.productId] ||
      oldData.productId,
    branchId: oldData.fromBranch,
    branchName: getBranchName(oldData.fromBranch),

    details: {
      transferId: oldData.id,

      fromBranch: oldData.fromBranch,
      fromBranchName: getBranchName(oldData.fromBranch),

      toBranch: oldData.toBranch,
      toBranchName: getBranchName(oldData.toBranch),

      qty: oldData.qty
    }
  });

    setTransfers(prev =>
      prev.map(item =>
        item.id === oldData.id
          ? { ...item, reversed: true }
          : item
      )
    );

  } else {

    setAdjustments(prev =>
      prev.map(item =>
        item.id === oldData.id
          ? { ...item, reversed: true }
          : item
      )
    );

  }

        toast.success(t("operations.undoSuccess"));
        setSelectedActivity(null);
        setIsEditing(false);
        setEditData(null);

      } catch (err) {
        console.error(err);
        toast.error(err);
      }
    };

    const handleAdjust = async () => {
      if (!isOwner) return;
      if (!adjustBranch || !adjustProduct || Number(adjustQty) <= 0) {
        toast.error(t("common.error"));
        return;
      }
      setAdjustLoading(true);
      try {
        const ref = doc(db, "inventory", `${adjustBranch}_${adjustProduct}`);

        await runTransaction(db, async (transaction) => {
          const snap = await transaction.get(ref);

          const currentQty = snap.exists()
            ? snap.data().quantity || 0
            : 0;

          let newQty;

          if (adjustType === "increase") {
            newQty = currentQty + Number(adjustQty);
          } else {
            if (Number(adjustQty) > currentQty) {
              throw new Error(t("operations.notEnoughStock"));
            }
            newQty = currentQty - Number(adjustQty);
          }

          transaction.set(ref, {
            branchId: adjustBranch,
            productId: adjustProduct,
            quantity: newQty
          }, { merge: true });
        });

        const docRef = await addDoc(collection(db, "adjustments"), {
          branchId: adjustBranch,
          productId: adjustProduct,
          adjustType,
          qty: Number(adjustQty),
          reason: adjustReason,
          user: user?.name || "unknown",
          businessDate: getBusinessDateKey(new Date()),
          createdAt: serverTimestamp(),
          reversed: false
        });
        await logAction({
    action: LOG_ACTIONS.ADJUST_STOCK,
    module: LOG_MODULES.INVENTORY,
    entityType: "product",

    performedBy: user?.uid || "",
    performedByName: user?.name || "unknown",

    targetId: adjustProduct,
    targetName:
      productMap[adjustProduct] ||
      adjustProduct,

    branchId: adjustBranch,
    branchName: getBranchName(adjustBranch),

    details: {
      qty: Number(adjustQty),
      adjustType,
      reason: adjustReason
    }
  });
        setAdjustments(prev => [
          {
            id: docRef.id, // 🔥 الصح
            branchId: adjustBranch,
            productId: adjustProduct,
            adjustType,
            qty: Number(adjustQty),
            reason: adjustReason,
            user: user?.name || "unknown",
            businessDate: getBusinessDateKey(new Date()),
            createdAt: new Date(),
            reversed: false
          },
          ...prev
        ]);

        toast.success(t("common.save"));

        setAdjustBranch("");
        setAdjustProduct("");
        setAdjustQty("");
        setAdjustReason("");
        setAdjustType("increase");
        setActiveAction(null);
        setAdjustLoading(false);

      } catch (err) {
        console.error(err);
        toast.error(err);
        setAdjustLoading(false);
      }
    };
    const handleCreateProduct = async () => {
      if (!isOwner) return;

      const isCustomReadyProduct =
        newProductType === CUSTOM_READY_PRODUCT_TYPE_OPTION;
      const isNewCustomSubcategory =
        newProductType === "product" &&
        newProductCategory === CUSTOM_PRODUCT_CATEGORY_OPTION;
      const isSelectingExistingCustomCategory =
        newProductType === "product" &&
        String(newProductCategory || "").startsWith("custom:");

      if (
        !newProductName.trim() ||
        !newProductType ||
        (newProductType === "oil" && (!newOilCategory || !newPricingTier)) ||
        (newProductType === "container" && !newProductSubCategory) ||
        ((newProductType === "product" || newProductType === "original") && !newProductCategory) ||
        (isCustomReadyProduct && !newCustomCategoryName.trim()) ||
        (isNewCustomSubcategory && !newCustomCategoryName.trim())
      ) {
        toast.error(t("operations.fillRequiredFields"));
        return;
      }

      const persistedProductType = isCustomReadyProduct ? "product" : newProductType;
      let productCategory = null;
      let customCategoryKey = null;
      let customCategoryName = null;

      if (isCustomReadyProduct || isNewCustomSubcategory) {
        const normalizedCategory = normalizeCustomProductCategory(newCustomCategoryName);
        if (!normalizedCategory.valid || normalizedCategory.reserved) {
          toast.error(tt(
            "اسم التصنيف لازم يكون من حرفين إلى 32 حرفًا، ولا يكون اسم تصنيف أساسي.",
            "Category name must be 2–32 characters and cannot match a reserved category."
          ));
          return;
        }
        const duplicateCategory = customProductCategories.some(
          (category) => category.key === normalizedCategory.key
        );
        if (duplicateCategory) {
          toast.error(tt(
            "التصنيف موجود بالفعل. اختاره من قائمة التصنيفات بدل إضافته مرة أخرى.",
            "This category already exists. Select it from the category list instead."
          ));
          return;
        }
        customCategoryKey = normalizedCategory.key;
        customCategoryName = normalizedCategory.name;
        productCategory = normalizedCategory.name;
      } else if (isSelectingExistingCustomCategory) {
        const selectedKey = newProductCategory.slice("custom:".length);
        const selectedCategory = customProductCategories.find(
          (category) => category.key === selectedKey
        );
        if (!selectedCategory) {
          toast.error(tt("التصنيف المحدد غير موجود. حدّث الصفحة وحاول مرة أخرى.", "Selected category was not found. Refresh and try again."));
          return;
        }
        customCategoryKey = selectedCategory.key;
        customCategoryName = selectedCategory.name;
        productCategory = selectedCategory.name;
      } else if (newProductType === "product") {
        productCategory = newProductCategory;
      } else if (newProductType === "original") {
        productCategory = "Original";
      } else if (newProductType === "container") {
        productCategory = "container";
      } else if (newProductType === "oil") {
        productCategory = newOilCategory === "French"
          ? "French"
          : newOilCategory === "Oriental"
            ? `Oriental-${newPricingTier}`
            : "Musk";
      }

      const existingProduct = products.find(
    p =>
      p.name.trim().toLowerCase() ===
      newProductName.trim().toLowerCase()
  );

  if (existingProduct) {

    toast.error(t("operations.productAlreadyExists"));

    return;

  }
      setCreateLoading(true);

      try {

        // 🔥 generate id
        const normalizedName = newProductName
          .trim()
          .replace(/\s+/g, "_")
          .toLowerCase();

        const productId = normalizedName;

        // 🔥 default thresholds
        let minStock = 3;

        if (newProductType === "oil") {
          minStock = 50;
        }

        if (
          newProductType === "container"
        ) {

          if (
            newProductSubCategory === "bottle"
          ) {
            minStock = 30;
          }

          if (
            newProductSubCategory === "box"
          ) {
            minStock = 15;
          }

          if (
            newProductSubCategory === "sample"
          ) {
            minStock = 10;
          }
        }

        // Keep the public product catalogue free of sensitive cost fields.
        // Product, protected cost record and branch inventory seeds commit together.
        const productBatch = writeBatch(db);
        productBatch.set(doc(db, "products", productId), {
          name: newProductName,
          type: persistedProductType,
          subCategory: newProductSubCategory || null,
          oilCategory: newOilCategory || null,
          category: productCategory,
          ...(customCategoryKey && { customCategoryKey, customCategoryName }),
          pricingTier: newPricingTier || null,
          muskType: newOilCategory === "Musk" ? newPricingTier : null,
          sellingPrice: (
            persistedProductType === "product" ||
            persistedProductType === "original"
          ) ? Number(newProductPrice) || 0 : null,
          minStock,
          createdAt: serverTimestamp(),
          createdBy: user?.name || "unknown",
          isArchived: false,
        });
        productBatch.set(doc(db, "productCosts", productId), {
          costPrice: Number(newProductCost) || 0,
          updatedAt: serverTimestamp(),
          updatedBy: user?.uid || "",
        });
        branches.forEach((branch) => {
          productBatch.set(doc(db, "inventory", `${branch.id}_${productId}`), {
            branchId: branch.id,
            productId,
            quantity: 0,
          });
        });
        await productBatch.commit();
        // 🔥 auto create pricing docs
          if (
            newProductType === "container" &&
            (
              newProductSubCategory === "bottle" ||
              newProductSubCategory === "sample"
            )
          ) {
            const normalizedName = newProductName
            .trim()
            .replace(/\s+/g, "_");
            const pricingDocs = [

              {
                id: `french_${newProductSubCategory}_${normalizedName}`,

                data: {
  category: "french",
  container: newProductSubCategory,
  size: newProductName,
  price: 0,
  productId
}
              },

              {
                id: `oriental_A_${newProductSubCategory}_${normalizedName}`,

                data: {
  category: "oriental",
  grade: "A",
  container: newProductSubCategory,
  size: newProductName,
  price: 0,
  productId
}
              },

              {
                id: `oriental_B_${newProductSubCategory}_${normalizedName}`,

                data: {
  category: "oriental",
  grade: "B",
  container: newProductSubCategory,
  size: newProductName,
  price: 0,
  productId
}
              },

              {
                id: `oriental_C_${newProductSubCategory}_${normalizedName}`,

                data: {
  category: "oriental",
  grade: "C",
  container: newProductSubCategory,
  size: newProductName,
  price: 0,
  productId
}
              }

            ];

            for (const item of pricingDocs) {

              await setDoc(
                doc(db, "pricing", item.id),
                item.data,
                { merge: true }
              );

            }
          }

        // 🔥 refresh products
        setProducts(prev => [
          ...prev,
          {
            id: productId,

            name: newProductName,

            type: persistedProductType,
            category: productCategory,
            ...(customCategoryKey && {
              customCategoryKey,
              customCategoryName,
            }),

            subCategory:
              newProductSubCategory || null,

            costPrice:
              Number(newProductCost) || 0,

            sellingPrice:
            (
              persistedProductType === "product" ||
              persistedProductType === "original"
            )
              ? Number(newProductPrice) || 0
              : null,

            minStock
          }
        ]);
        await logAction({
    action: LOG_ACTIONS.CREATE_PRODUCT,
    module: LOG_MODULES.PRODUCTS,

    entityType: "product",

    performedBy: user?.uid || "",
    performedByName: user?.name || "unknown",

    targetId: productId,
    targetName: newProductName,

    after: {
      name: newProductName,
      type: persistedProductType,
      ...(customCategoryKey && { customCategoryName, customCategoryKey }),
    }
  });
        toast.success(t("operations.productCreated"));

        // 🔥 reset
        setNewProductName("");
        setNewProductType("");
        setNewProductCategory("");
        setNewCustomCategoryName("");
        setNewProductSubCategory("");
        setNewProductCost("");
        setNewProductPrice("");
        setNewOilCategory("");
        setNewPricingTier("");

        setActiveAction(null);

      } catch (err) {

    console.error(err);

    toast.error(err);

  } finally {

    setCreateLoading(false);

  }
    };
    const handleArchiveProduct = async (product) => {
    if (!isOwner) return;

    const confirmArchive = localizedConfirm(
  t("operations.confirmArchive", {
    product: product.name
  })
);

    if (!confirmArchive) return;

    try {

      await setDoc(
        doc(db, "products", product.id),
        {
          isArchived: true,
          archived: true,
          status: "archived",
        },
        { merge: true }
      );
      await logAction({
    action: LOG_ACTIONS.ARCHIVE_PRODUCT,
    module: LOG_MODULES.PRODUCTS,

    entityType: "product",

    performedBy: user?.uid || "",
    performedByName: user?.name || "unknown",

    targetId: product.id,
    targetName: product.name
  });
  setProductLogs(prev => [
    {
      action: "archive",

      productName: product.name,

      type: product.type,

      user:
        user?.name || "unknown",

      createdAt: new Date()
    },
    ...prev
  ]);


      // 🔥 remove from local state
      setProducts(prev =>
        prev.filter(p => p.id !== product.id)
      );
      setArchivedProducts(prev => [
    ...prev,
    {
      ...product,
      isArchived: true,
      archived: true,
      status: "archived",
    }
  ]);

      toast.success(t("operations.productArchived"));

    } catch (err) {

      console.error(err);

      toast.error(err);

    }
  };
  const handleRestoreProduct = async (product) => {
    if (!isOwner) return;

    try {

      await setDoc(
        doc(db, "products", product.id),
        {
          isArchived: false,
          archived: false,
          status: "active",
        },
        { merge: true }
      );

      await logAction({
    action: LOG_ACTIONS.RESTORE_PRODUCT,
    module: LOG_MODULES.PRODUCTS,

    entityType: "product",

    performedBy: user?.uid || "",
    performedByName: user?.name || "unknown",

    targetId: product.id,
    targetName: product.name
  });
      setProductLogs(prev => [
    {
      action: "restore",

      productName: product.name,

      type: product.type,

      user:
        user?.name || "unknown",

      createdAt: new Date()
    },
    ...prev
  ]);

      setArchivedProducts(prev =>
        prev.filter(p => p.id !== product.id)
      );

      setProducts(prev => [
        ...prev,
        {
          ...product,
          isArchived: false,
          archived: false,
          status: "active",
        }
      ]);

      toast.success(t("operations.productRestored"));

    } catch (err) {

      console.error(err);

      toast.error(err);

    }

  };
  const handleSaveProductEdit = async () => {
    if (!isOwner) return;

    if (
      !editingProduct ||
      !editProductData
    ) return;

    try {
      const updatedData = {
  ...editProductData
};

if (
  updatedData.type === "container"
) {
  updatedData.category = "container";

  updatedData.oilCategory = null;
  updatedData.pricingTier = null;
  updatedData.muskType = null;
}

if (updatedData.type === "oil") {

  updatedData.subCategory = null;

  if (updatedData.oilCategory === "French") {

    updatedData.category = "French";

  } else if (
    updatedData.oilCategory === "Oriental"
  ) {

    updatedData.category =
      `Oriental-${updatedData.pricingTier}`;

  } else if (
    updatedData.oilCategory === "Musk"
  ) {

    updatedData.category = "Musk";
  }

} else {

  updatedData.oilCategory = null;
  updatedData.pricingTier = null;
  updatedData.muskType = null;
}
const beforeData = {
  name: editingProduct.name,
  type: editingProduct.type,
  category: editingProduct.category,
  subCategory: editingProduct.subCategory,
  oilCategory: editingProduct.oilCategory,
  pricingTier: editingProduct.pricingTier,
  muskType: editingProduct.muskType,
  costPrice: editingProduct.costPrice,
  minStock: editingProduct.minStock
};

const afterData = {
  name: updatedData.name || null,
  type: updatedData.type || null,
  category: updatedData.category || null,
  subCategory: updatedData.subCategory || null,
  oilCategory: updatedData.oilCategory || null,
  pricingTier: updatedData.pricingTier || null,
  muskType: updatedData.muskType || null,
  costPrice: Number(updatedData.costPrice) || 0,
  minStock: Number(updatedData.minStock) || 0
};
const changedBefore = {};
const changedAfter = {};

Object.keys(afterData).forEach((key) => {

  if (
    JSON.stringify(beforeData[key]) !==
    JSON.stringify(afterData[key])
  ) {

    changedBefore[key] = beforeData[key];
    changedAfter[key] = afterData[key];

  }

});
if (Object.keys(changedAfter).length === 0) {
  toast.error(t("operations.noChanges"));
  return;
}
const updateData = {
  name: updatedData.name,
  type: updatedData.type,
  category: updatedData.category,
  subCategory: updatedData.subCategory,
  oilCategory: updatedData.oilCategory,
  pricingTier: updatedData.pricingTier,
  muskType: updatedData.muskType,
  minStock: Number(updatedData.minStock) || 0,
};

// احذف أي قيمة undefined فقط
Object.keys(updateData).forEach((key) => {
  if (updateData[key] === undefined) {
    delete updateData[key];
  }
});

const productUpdateBatch = writeBatch(db);
productUpdateBatch.update(doc(db, "products", editingProduct.id), updateData);
productUpdateBatch.set(doc(db, "productCosts", editingProduct.id), {
  costPrice: Number(updatedData.costPrice) || 0,
  updatedAt: serverTimestamp(),
  updatedBy: user?.uid || "",
}, { merge: true });
await productUpdateBatch.commit();
await logAction({
  action: LOG_ACTIONS.UPDATE_PRODUCT,
  module: LOG_MODULES.PRODUCTS,

  entityType: "product",

  performedBy: user?.uid || "",
  performedByName: user?.name || "unknown",

  targetId: editingProduct.id,
  targetName: editProductData.name,

  before: changedBefore,
after: changedAfter
});

      setProductLogs(prev => [
        {
          action: "edit",

          productName:
            editProductData.name,

          type:
            editingProduct.type,

          user:
            user?.name || "unknown",

          createdAt:
            new Date()
        },
        ...prev
      ]);

      setProducts(prev =>
  prev.map(product =>
    product.id === editingProduct.id
      ? {
          ...product,
          ...updatedData
        }
      : product
  )
);

      toast.success(
        "Product updated"
      );

      setEditingProduct(null);

      setEditProductData(null);

    } catch (err) {

      console.error(err);

      toast.error(err);

    }

  };
  const openProductHistory = async (product) => {
  if (!isOwner) return;
  try {
    const q = query(
      collection(db, "logs"),
      where("targetId", "==", product.id),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    const snapshot = await getDocs(q);

    const productLogs = snapshot.docs
      .map((doc) =>
        normalizeLog({
          id: doc.id,
          ...doc.data(),
        })
      )
      .sort((a, b) => {
        const aTime = a.createdAt?.seconds
          ? a.createdAt.seconds
          : new Date(a.createdAt).getTime();

        const bTime = b.createdAt?.seconds
          ? b.createdAt.seconds
          : new Date(b.createdAt).getTime();

        return bTime - aTime;
      });

    setProductHistory(productLogs);
    setSelectedProductHistory(product);
  } catch (error) {
    console.error(
      "Failed to load product history:",
      error
    );

    toast.error(
      t("common.error")
    );
  }
};




    const sortedBranches = useMemo(() => {
      const orderMap = Object.fromEntries(
      BRANCH_ORDER.map((id, index) => [id, index])
      );
      return [...branches].sort((a, b) => {
        const keyA = BRANCH_KEY_MAP[a.name];
        const keyB = BRANCH_KEY_MAP[b.name];

        const indexA = orderMap[keyA] ?? 999;
        const indexB = orderMap[keyB] ?? 999;

        return indexA - indexB;
      });
    }, [branches]);

    const transferSourceBranches = isOwner
      ? sortedBranches
      : sortedBranches.filter((branch) => (user?.branchIds || []).includes(branch.id));

    const handleEditSave = async () => {
  if (!isOwner) return;
  if (!editData || !selectedActivity) return;

  const oldData = selectedActivity;

  if (Number(oldData.qty) === Number(editData.qty)) {
    toast.error(t("operations.noChanges"));
    return;
  }

  if (oldData.reversed) {
    toast.error(t("operations.alreadyReversed"));
    return;
  }

  try {
        // 🔴 1) reverse القديم
        if (oldData.actionType === "transfer") {
    const amount = Number(oldData.qty);

    const fromRef = doc(
      db,
      "inventory",
      `${oldData.fromBranch}_${oldData.productId}`
    );

    const toRef = doc(
      db,
      "inventory",
      `${oldData.toBranch}_${oldData.productId}`
    );

          await runTransaction(db, async (t) => {
            const fromSnap = await t.get(fromRef);
            const toSnap = await t.get(toRef);

            const fromQty = fromSnap.exists()
              ? fromSnap.data().quantity || 0
              : 0;
            const toQty = toSnap.exists()
              ? toSnap.data().quantity || 0
              : 0;

            t.set(
              fromRef,
              { quantity: fromQty + amount },
              { merge: true }
            );

            if (toQty - amount < 0) {
              throw new Error(
  t("operations.invalidReverseTransfer")
);
            }

            t.set(
              toRef,
              { quantity: toQty - amount },
              { merge: true }
            );
          });
        }

        if (oldData.actionType === "adjust") {
          const { branchId, productId, qty, adjustType } = oldData;

          const ref = doc(db, "inventory", `${branchId}_${productId}`);

          await runTransaction(db, async (t) => {
            const snap = await t.get(ref);
            const currentQty = snap.exists()
              ? snap.data().quantity || 0
              : 0;

            let reversed =
              adjustType === "increase"
                ? currentQty - qty
                : currentQty + qty;

            if (reversed < 0) {
              throw new Error(
  t("operations.invalidReverseOperation")
);
            }

            t.set(ref, { quantity: reversed }, { merge: true });
          });
        }

        // 🟢 2) apply الجديد
        if (oldData.actionType === "transfer") {
    const { qty } = editData;

    const fromRef = doc(
      db,
      "inventory",
      `${oldData.fromBranch}_${oldData.productId}`
    );

    const toRef = doc(
      db,
      "inventory",
      `${oldData.toBranch}_${oldData.productId}`
    );

          await runTransaction(db, async (t) => {
            const fromSnap = await t.get(fromRef);
            const toSnap = await t.get(toRef);

            const fromQty = fromSnap.exists()
              ? fromSnap.data().quantity || 0
              : 0;
            const toQty = toSnap.exists()
              ? toSnap.data().quantity || 0
              : 0;

            const amount = Number(qty);

            if (fromQty < amount) throw new Error(
  t("operations.notEnoughStock")
);

            t.set(fromRef, { quantity: fromQty - amount }, { merge: true });
            t.set(toRef, { quantity: toQty + amount }, { merge: true });
          });
        }

        if (oldData.actionType === "adjust") {
          const {
            branchId,
            productId,
            adjustType
          } = oldData;

          const qty = Number(editData.qty);

          const ref = doc(db, "inventory", `${branchId}_${productId}`);

          await runTransaction(db, async (t) => {
            const snap = await t.get(ref);
            const currentQty = snap.exists()
              ? snap.data().quantity || 0
              : 0;

            if (adjustType === "decrease" && Number(qty) > currentQty) {
              throw new Error(
  t("operations.notEnoughStock")
);
            }

            let newQty =
              adjustType === "increase"
                ? currentQty + Number(qty)
                : currentQty - Number(qty);

            if (newQty < 0) {
              throw new Error(
  t("operations.invalidQuantity")
);
            }

            t.set(ref, { quantity: newQty }, { merge: true });
          });
        }
        // 🔥 3) update document
        const collectionName =
        oldData.actionType === "transfer"
          ? "transfers"
          : "adjustments";

        const editEvent = {
          fromQty: Number(oldData.qty),
          toQty: Number(editData.qty),
          businessDate: getBusinessDateKey(new Date()),
          editedAt: new Date().toISOString(),
          editedBy: user?.uid || "",
          editedByName: user?.name || user?.displayName || user?.email || "unknown",
        };

        const cleanData = {
          qty: Number(editData.qty),
          editHistory: [
            ...(Array.isArray(oldData.editHistory) ? oldData.editHistory : []),
            editEvent,
          ],
        };

        await updateDoc(
          doc(db, collectionName, oldData.id),
          cleanData
        );
        if (collectionName === "transfers") {
    setTransfers(prev =>
      prev.map(item =>
        item.id === oldData.id
          ? { ...item, ...cleanData }
          : item
      )
    );
  } else {
    setAdjustments(prev =>
      prev.map(item =>
        item.id === oldData.id
          ? { ...item, ...cleanData }
          : item
      )
    );
  }
       await logAction({
  action: LOG_ACTIONS.EDIT_ACTIVITY,

  module: LOG_MODULES.INVENTORY,

  entityType: "product",

  performedBy: user?.uid || "",
  performedByName: user?.name || "unknown",

  targetId: oldData.productId,

  targetName:
    productMap[oldData.productId] ||
    oldData.productId,

  ...(oldData.branchId
    ? getLogBranchData(oldData.branchId)
    : {}),

  before: {
    qty: oldData.qty
  },

  after: {
    qty: editData.qty
  },

  details: {
    activityId: oldData.id,
    activityType: oldData.actionType,

    ...(oldData.fromBranch && {
      fromBranch: oldData.fromBranch,
      fromBranchName: getBranchName(oldData.fromBranch)
    }),

    ...(oldData.toBranch && {
      toBranch: oldData.toBranch,
      toBranchName: getBranchName(oldData.toBranch)
    })
  }
});

        toast.success(t("common.updated"));
        setIsEditing(false);
        setSelectedActivity(null);
        setEditData(null);

      } catch (err) {
        console.error(err);
        toast.error(err);
      }
    };
    const groupedProducts = useMemo(() => {

    return filteredProducts.reduce(
      (acc, product) => {

        const type =
          product.type || "other";

        if (!acc[type]) {
          acc[type] = [];
        }

        acc[type].push(product);

        return acc;

      },
      {}
    );

  }, [filteredProducts]);


    return (
      <>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              borderRadius: "10px",
              fontSize: "14px"
            }
          }}
        />
        <div style={{
          padding: "clamp(16px, 3vw, 30px)",
          maxWidth: "1120px",
          margin: "0 auto"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
            <div style={{
              width: 44,
              height: 44,
              flex: "0 0 44px",
              display: "grid",
              placeItems: "center",
              borderRadius: 14,
              color: theme.colors.primary,
              background: theme.colors.infoSoft || "#eff6ff",
              border: `1px solid ${theme.colors.cardBorder || "#dbeafe"}`,
            }}>
              <Settings2 size={21} strokeWidth={1.9} />
            </div>
            <h1 style={{
              fontSize: 24,
              fontWeight: 750,
              margin: 0,
              color: theme.colors.text || "#111827",
              letterSpacing: "-0.02em",
            }}>
              {t("operations.title")}
            </h1>
          </div>

          <div
            style={{
              background: "#ffffff",
              padding: "clamp(16px, 2.5vw, 26px)",
              border: "1px solid #EAECF0",
              borderRadius: "20px",
              boxShadow: "0 8px 24px rgba(16,24,40,0.045)",
              marginTop: "12px",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
            }}
          >
            <div style={{
              display: "grid",
              gridTemplateColumns:
              "repeat(auto-fit,minmax(190px,1fr))",
              gap: "12px",
              marginTop: "0px"
            }}>
              {canUseTransfer && <AppButton
  type="button"
  fullWidth
  size="lg"
  onClick={() => {
    setActiveAction(activeAction === "transfer" ? null : "transfer");
    setProductsAccordionOpen(false);
  }}
  style={{
    minHeight: 54,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    border: `1px solid ${activeAction === "transfer" ? theme.colors.primary : theme.colors.cardBorder || "#e5e7eb"}`,
    background: activeAction === "transfer" ? theme.colors.primary : "#fff",
    color: activeAction === "transfer" ? "#fff" : theme.colors.text || "#344054",
    boxShadow: activeAction === "transfer" ? "0 8px 18px rgba(37, 99, 235, .16)" : "0 1px 2px rgba(16, 24, 40, .04)",
    fontWeight: 650,
    transition: "all .18s ease",
  }}
>
  <ArrowLeftRight size={18} strokeWidth={2} />
  {t("operations.transfer")}
</AppButton>}

              {isOwner && <>
              <AppButton
  type="button"
  fullWidth
  size="lg"
  onClick={() => {
    setActiveAction(activeAction === "adjust" ? null : "adjust");
    setProductsAccordionOpen(false);
  }}
  style={{
    minHeight: 54,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    border: `1px solid ${activeAction === "adjust" ? theme.colors.primary : theme.colors.cardBorder || "#e5e7eb"}`,
    background: activeAction === "adjust" ? theme.colors.primary : "#fff",
    color: activeAction === "adjust" ? "#fff" : theme.colors.text || "#344054",
    boxShadow: activeAction === "adjust" ? "0 8px 18px rgba(37, 99, 235, .16)" : "0 1px 2px rgba(16, 24, 40, .04)",
    fontWeight: 650,
    transition: "all .18s ease",
  }}
>
  <Scale size={18} strokeWidth={2} />
  {t("operations.adjust")}
</AppButton>
              <div
    style={{
      alignSelf: "stretch"
    }}
  >

    <AppButton
  type="button"
  fullWidth
  size="lg"
  onClick={() => {
    const nextState = !productsAccordionOpen;
    setProductsAccordionOpen(nextState);
    setActiveAction(null);
  }}
  style={{
    minHeight: 54,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    border: `1px solid ${productsAccordionOpen ? theme.colors.primary : theme.colors.cardBorder || "#e5e7eb"}`,
    background: productsAccordionOpen ? theme.colors.primary : "#fff",
    color: productsAccordionOpen ? "#fff" : theme.colors.text || "#344054",
    boxShadow: productsAccordionOpen ? "0 8px 18px rgba(37, 99, 235, .16)" : "0 1px 2px rgba(16, 24, 40, .04)",
    fontWeight: 650,
    fontSize: "15px",
    transition: "all .18s ease",
  }}
>
  <Boxes size={18} strokeWidth={2} />
  {t("operations.products")}
</AppButton>

    <div
      style={{
        maxHeight:
          productsAccordionOpen
            ? "1000px"
            : "0px",

        overflowY: "auto",

        transition:
          "max-height 0.28s ease, opacity 0.2s ease",
        opacity: productsAccordionOpen ? 1 : 0,
        marginTop:
          productsAccordionOpen
            ? "12px"
            : "0px"
      }}
    >

        {/* ADD PRODUCT BUTTON */}

        <AppButton
  type="button"
  fullWidth
  size="lg"
  onClick={() =>
    setActiveAction(
      activeAction === "addProduct"
        ? null
        : "addProduct"
    )
  }
  style={{
    background: activeAction === "addProduct" ? theme.colors.primary : "#fff",
    color: activeAction === "addProduct" ? "#fff" : theme.colors.text || "#344054",
    border: `1px solid ${activeAction === "addProduct" ? theme.colors.primary : theme.colors.cardBorder || "#e5e7eb"}`,
    borderRadius: 12,
    fontWeight: 650,
    marginBottom: 10,
  }}
>
  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><PackagePlus size={17} />{t("operations.addProduct")}</span>
</AppButton>

        {/* PRODUCTS MANAGEMENT BUTTON */}

        <AppButton
  type="button"
  fullWidth
  size="lg"
  onClick={() =>
    setActiveAction(
      activeAction === "productsManagement"
        ? null
        : "productsManagement"
    )
  }
  style={{
    background: activeAction === "productsManagement" ? theme.colors.primary : "#fff",
    color: activeAction === "productsManagement" ? "#fff" : theme.colors.text || "#344054",
    border: `1px solid ${activeAction === "productsManagement" ? theme.colors.primary : theme.colors.cardBorder || "#e5e7eb"}`,
    borderRadius: 12,
    fontWeight: 650,
  }}
>
  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Package size={17} />{t("operations.productsManagement")}</span>
</AppButton>

    </div>
  </div>
              </>}

            </div>
            <div
  style={{
    maxHeight:
      activeAction === "transfer"
        ? "1000px"
        : "0px",

    opacity:
      activeAction === "transfer"
        ? 1
        : 0,

    transform:
      activeAction === "transfer"
        ? "translateY(0)"
        : "translateY(-10px)",

    overflow: "hidden",

    transition:
      "max-height 0.35s ease, opacity 0.25s ease, transform 0.3s ease",
  }}
>
  <AppCard
    padding="lg"
    radius="lg"
    shadow="sm"
    style={{
      marginTop: theme.spacing.lg,
      border: `1px solid ${theme.colors.cardBorder}`,
    }}
  >
    <h3
      style={{
        margin: 0,
        marginBottom: theme.spacing.md,
        fontSize: 18,
        fontWeight: 700,
        color: theme.colors.text,
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: 9 }}><ArrowLeftRight size={19} />{t("operations.transfer")}</span>
    </h3>

    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: theme.spacing.md,
      }}
    >
      {/* From Branch */}
      <div>
        <label
          style={{
            display: "block",
            marginBottom: theme.spacing.xs,
            fontSize: 13,
            fontWeight: 600,
            color: theme.colors.text,
          }}
        >
          {t("operations.fromBranch")}
        </label>

        <AppSelect
          value={fromBranch}
          onChange={(e) =>
            setFromBranch(e.target.value)
          }
        >
          <option value="">
            {t("operations.fromBranch")}
          </option>

          {transferSourceBranches.map((b) => (
            <option
              key={b.id}
              value={b.id}
            >
              {getBranchName(b.id)}
            </option>
          ))}
        </AppSelect>
      </div>

      {/* To Branch */}
      <div>
        <label
          style={{
            display: "block",
            marginBottom: theme.spacing.xs,
            fontSize: 13,
            fontWeight: 600,
            color: theme.colors.text,
          }}
        >
          {t("operations.toBranch")}
        </label>

        <AppSelect
          value={toBranch}
          onChange={(e) =>
            setToBranch(e.target.value)
          }
        >
          <option value="">
            {t("operations.toBranch")}
          </option>

          {sortedBranches.map((b) => (
            <option
              key={b.id}
              value={b.id}
            >
              {getBranchName(b.id)}
            </option>
          ))}
        </AppSelect>
      </div>

      {/* Product */}
      <div>
        <label
          style={{
            display: "block",
            marginBottom: theme.spacing.xs,
            fontSize: 13,
            fontWeight: 600,
            color: theme.colors.text,
          }}
        >
          {t("operations.selectProduct")}
        </label>

        <AppSelect
          value={productId}
          onChange={(e) =>
            setProductId(e.target.value)
          }
        >
          <option value="">
            {t("operations.selectProduct")}
          </option>

          {products.map((p) => (
            <option
              key={p.id}
              value={p.id}
            >
              {p.name}
            </option>
          ))}
        </AppSelect>
      </div>

      {/* Available */}
      <div
        style={{
          padding: theme.spacing.sm,
          borderRadius: theme.radius.md,
          background: theme.colors.infoSoft,
          color: theme.colors.text,
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        {t("operations.available")}:{" "}
        {formatInteger(availableQty, lang)}
      </div>

      {/* Quantity */}
      <AppInput
        type="number"
        min="1"
        max={availableQty}
        placeholder={t("operations.quantity")}
        value={qty}
        onChange={(e) => {
          const val = e.target.value;

          if (
            val === "" ||
            Number(val) <= availableQty
          ) {
            setQty(val);
          }
        }}
      />

      {/* Effective transfer date */}
      <div>
        <label
          style={{
            display: "block",
            marginBottom: theme.spacing.xs,
            fontSize: 13,
            fontWeight: 600,
            color: theme.colors.text,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
            <CalendarDays size={15} />
            {t("operations.transferDate")}
          </span>
        </label>
        <AppInput
          type="date"
          value={transferDate}
          max={getLocalDateKey()}
          onChange={(event) => setTransferDate(event.target.value)}
        />
        <p style={{ margin: "6px 0 0", color: theme.colors.textSecondary, fontSize: 12, lineHeight: 1.6 }}>
          {t("operations.transferDateHint")}
        </p>
        {transferDate && transferDate < getLocalDateKey() && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 9, padding: "10px 12px", borderRadius: 11, border: "1px solid #F2D3A5", background: "#FFF8EC", color: "#8A4B08", fontSize: 12, lineHeight: 1.6 }}>
            <CalendarDays size={16} style={{ flex: "0 0 auto", marginTop: 1 }} />
            <span>{isOwner ? t("operations.backdatedTransferOwnerNotice") : t("operations.backdatedTransferNotice")}</span>
          </div>
        )}
      </div>

      {Number(qty) > availableQty && (
        <p
          style={{
            margin: 0,
            color: theme.colors.danger,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><AlertTriangle size={15} />{t("operations.exceedStock")}</span>
        </p>
      )}

      {/* Submit */}
      <AppButton
        type="button"
        fullWidth
        size="lg"
        variant="primary"
        loading={transferLoading}
        disabled={
          transferLoading ||
          !fromBranch ||
          !toBranch ||
          !productId ||
          !transferDate ||
          Number(qty) <= 0 ||
          Number(qty) > availableQty
        }
        onClick={handleTransfer}
      >
        {transferLoading
          ? (isOwner ? t("operations.loadingTransfer") : t("operations.submittingTransferRequest"))
          : <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><ArrowLeftRight size={17} />{isOwner ? t("operations.transfer") : t("operations.submitTransferRequest")}</span>}
      </AppButton>
    </div>
  </AppCard>
</div>
            {activeAction === "transfer" && (
              <TransferRequestsPanel
                user={user}
                focusRequestId={transferRequestId}
                requests={transferRequests}
                loading={transferRequestsLoading}
                branches={sortedBranches}
                products={products}
                getBranchName={getBranchName}
                lang={lang}
                t={t}
                actionLoadingId={requestActionLoadingId}
                onApprove={handleApproveTransferRequest}
                onReject={handleRejectTransferRequest}
              />
            )}
            {isOwner && <div
  style={{
    maxHeight:
      activeAction === "adjust"
        ? "1000px"
        : "0px",

    opacity:
      activeAction === "adjust"
        ? 1
        : 0,

    transform:
      activeAction === "adjust"
        ? "translateY(0)"
        : "translateY(-10px)",

    overflow: "hidden",

    transition:
      "max-height 0.35s ease, opacity 0.25s ease, transform 0.3s ease",
  }}
>
  <AppCard
    padding="lg"
    radius="lg"
    shadow="sm"
    style={{
      marginTop: theme.spacing.lg,
      border: `1px solid ${theme.colors.cardBorder}`,
    }}
  >
    <h3
      style={{
        margin: 0,
        marginBottom: theme.spacing.md,
        fontSize: 18,
        fontWeight: 700,
        color: theme.colors.text,
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: 9 }}><Scale size={19} />{t("operations.adjust")}</span>
    </h3>

    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: theme.spacing.md,
      }}
    >
      {/* Branch */}
      <div>
        <label
          style={{
            display: "block",
            marginBottom: theme.spacing.xs,
            fontSize: 13,
            fontWeight: 600,
            color: theme.colors.text,
          }}
        >
          {t("branches.select")}
        </label>

        <AppSelect
          value={adjustBranch}
          onChange={(e) =>
            setAdjustBranch(e.target.value)
          }
        >
          <option value="">
            {t("branches.select")}
          </option>

          {sortedBranches.map((b) => (
            <option
              key={b.id}
              value={b.id}
            >
              {getBranchName(b.id)}
            </option>
          ))}
        </AppSelect>
      </div>

      {/* Product */}
      <div>
        <label
          style={{
            display: "block",
            marginBottom: theme.spacing.xs,
            fontSize: 13,
            fontWeight: 600,
            color: theme.colors.text,
          }}
        >
          {t("operations.selectProduct")}
        </label>

        <AppSelect
          value={adjustProduct}
          onChange={(e) =>
            setAdjustProduct(e.target.value)
          }
        >
          <option value="">
            {t("operations.selectProduct")}
          </option>

          {products.map((p) => (
            <option
              key={p.id}
              value={p.id}
            >
              {p.name}
            </option>
          ))}
        </AppSelect>
      </div>

      {/* Available */}
      <div
        style={{
          padding: theme.spacing.sm,
          borderRadius: theme.radius.md,
          background: theme.colors.successSoft,
          color: theme.colors.text,
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        {t("operations.available")}:{" "}
        {formatInteger(adjustAvailableQty, lang)}
      </div>

      {/* Adjustment Type */}
      <div>
        <label
          style={{
            display: "block",
            marginBottom: theme.spacing.xs,
            fontSize: 13,
            fontWeight: 600,
            color: theme.colors.text,
          }}
        >
          {t("operations.type")}
        </label>

        <AppSelect
          value={adjustType}
          onChange={(e) =>
            setAdjustType(e.target.value)
          }
        >
          <option value="increase">
            + {t("operations.increase")}
          </option>

          <option value="decrease">
            − {t("operations.decrease")}
          </option>
        </AppSelect>
      </div>

      {/* Quantity */}
      <AppInput
        type="number"
        min="1"
        value={adjustQty}
        placeholder={t("operations.quantity")}
        onChange={(e) => {
          const val = e.target.value;

          if (
            val === "" ||
            adjustType === "increase" ||
            Number(val) <= adjustAvailableQty
          ) {
            setAdjustQty(val);
          }
        }}
      />

      {adjustType === "decrease" &&
        Number(adjustQty) >
          adjustAvailableQty && (
          <p
            style={{
              margin: 0,
              color: theme.colors.danger,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><AlertTriangle size={15} />{t("operations.exceedStock")}</span>
          </p>
        )}

      {/* Reason */}
      <AppInput
        type="text"
        value={adjustReason}
        placeholder={t("operations.reason")}
        onChange={(e) =>
          setAdjustReason(e.target.value)
        }
      />

      {/* Submit */}
      <AppButton
        type="button"
        fullWidth
        size="lg"
        variant="success"
        loading={adjustLoading}
        disabled={
          adjustLoading ||
          !adjustBranch ||
          !adjustProduct ||
          Number(adjustQty) <= 0 ||
          (adjustType === "decrease" &&
            Number(adjustQty) >
              adjustAvailableQty)
        }
        onClick={handleAdjust}
      >
        {adjustLoading
          ? t("operations.loadingAdjust")
          : <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Scale size={17} />{t("operations.adjust")}</span>}
      </AppButton>
    </div>
  </AppCard>
</div>}
            {isOwner && activeAction === "addProduct" && (

  <AddProductSection

    activeAction={activeAction}

    newProductName={newProductName}
    setNewProductName={setNewProductName}

    newProductType={newProductType}
    setNewProductType={setNewProductType}

    newProductCategory={newProductCategory}
    setNewProductCategory={setNewProductCategory}
    customCategories={customProductCategories}
    newCustomCategoryName={newCustomCategoryName}
    setNewCustomCategoryName={setNewCustomCategoryName}

    newOilCategory={newOilCategory}
    setNewOilCategory={setNewOilCategory}

    newProductSubCategory={newProductSubCategory}
    setNewProductSubCategory={setNewProductSubCategory}

    newPricingTier={newPricingTier}
    setNewPricingTier={setNewPricingTier}

    newProductCost={newProductCost}
    setNewProductCost={setNewProductCost}

    newProductPrice={newProductPrice}
    setNewProductPrice={setNewProductPrice}

    createLoading={createLoading}

    handleCreateProduct={handleCreateProduct}

  />

  )}
            {isOwner && activeAction === "productsManagement" && (

  <>

  <ProductsManagement
    openProductHistory={
      openProductHistory
    }
    activeAction={activeAction}
    COLORS={COLORS}

    groupedProducts={groupedProducts}

    openGroups={openGroups}
    setOpenGroups={setOpenGroups}

    openContainerGroups={openContainerGroups}
    setOpenContainerGroups={setOpenContainerGroups}

    openOilGroups={openOilGroups}
    setOpenOilGroups={setOpenOilGroups}

    handleArchiveProduct={handleArchiveProduct}

    productSearch={productSearch}
    setProductSearch={setProductSearch}
  setEditingProduct={setEditingProduct}

  setEditProductData={
    setEditProductData
  }

  />

  <ArchivedProducts

    archivedProducts={archivedProducts}

    handleRestoreProduct={
      handleRestoreProduct
    }

  />

  </>

  )}
            {isOwner && <LogsSection

    t={t}
    lang={lang}
    COLORS={COLORS}
    productsAccordionOpen={productsAccordionOpen}
    search={search}
    setSearch={setSearch}

    filterBranch={filterBranch}
    setFilterBranch={setFilterBranch}
    activityTypeFilter={activityTypeFilter}
    setActivityTypeFilter={setActivityTypeFilter}
    activityDateFrom={activityDateFrom}
    setActivityDateFrom={setActivityDateFrom}
    activityDateTo={activityDateTo}
    setActivityDateTo={setActivityDateTo}
    activityBackdatedOnly={activityBackdatedOnly}
    setActivityBackdatedOnly={setActivityBackdatedOnly}

    sortedBranches={sortedBranches}
    getBranchName={getBranchName}

    activeLogTab={activeLogTab}
    setActiveLogTab={setActiveLogTab}

    filteredActivities={filteredActivities}

    setSelectedActivity={setSelectedActivity}

    productMap={productMap}

    productLogs={productLogs}

    logSearch={logSearch}
    setLogSearch={setLogSearch}

    logFilter={logFilter}
    setLogFilter={setLogFilter}

  />}

          </div>

        </div>
        {isOwner && <EditProductModal
          t={t}
          editingProduct={editingProduct}
          editProductData={editProductData}
          setEditProductData={setEditProductData}
          setEditingProduct={setEditingProduct}
          handleSaveProductEdit={handleSaveProductEdit}
        />}
        {isOwner && <ProductHistoryModal

    selectedProductHistory={
      selectedProductHistory
    }

    setSelectedProductHistory={
      setSelectedProductHistory
    }

    productHistory={
      productHistory
    }

  />}
        {isOwner && selectedActivity && (
          <div
            onClick={() => {
  setSelectedActivity(null);
  setIsEditing(false);
  setEditData(null);
}}
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background: "rgba(0,0,0,0.4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 999
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "#fff",
                padding: "25px",
                borderRadius: "20px",
                width: "420px",
                boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
                animation: "fadeIn 0.2s ease"
              }}
            >
              <h3 style={{
                marginBottom: "15px",
                fontSize: "18px",
                fontWeight: "700"
              }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  {selectedActivity.actionType === "transfer" ? <ArrowLeftRight size={18} /> : <Scale size={18} />}
                  {selectedActivity.actionType === "transfer" ? t("operations.transfer") : t("operations.adjust")}
                </span>
              </h3>

              <p style={{ marginBottom: "8px" }}>
                <strong>{t("operations.product")}:</strong>{" "}
                {productMap[selectedActivity.productId] || selectedActivity.productId}
              </p>

              {selectedActivity.actionType === "transfer" && (
                <>
                  <p style={{ marginBottom: "8px" }}>
                    {t("operations.fromBranch")}:
                    {getBranchName(selectedActivity.fromBranch)}
                  </p>

                  <p style={{ marginBottom: "8px" }}>
                    {t("operations.toBranch")}:
                    {getBranchName(selectedActivity.toBranch)}
                  </p>
                  <p style={{ marginBottom: "8px" }}>
                    <strong>{t("operations.transferDate")}:</strong>{" "}
                    {selectedActivity.transferDate || getCreatedAtDateKey(selectedActivity)}
                    {selectedActivity.transferDate && selectedActivity.transferDate < getCreatedAtDateKey(selectedActivity) && (
                      <span style={{ display: "inline-flex", marginInlineStart: 8, padding: "3px 8px", borderRadius: 999, background: "#FFF8EC", border: "1px solid #F2D3A5", color: "#8A4B08", fontSize: 11, fontWeight: 700 }}>
                        {t("operations.backdatedTransfer")}
                      </span>
                    )}
                  </p>
                  <p style={{ marginBottom: "8px" }}>
                    <strong>{t("operations.transferRegisteredAt")}:</strong>{" "}
                    {selectedActivity.createdAt?.toDate
                      ? selectedActivity.createdAt.toDate().toLocaleString(lang === "ar" ? "ar-EG" : "en-US")
                      : selectedActivity.createdAt
                        ? new Date(selectedActivity.createdAt).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")
                        : "—"}
                  </p>
                </>
              )}

              {selectedActivity.actionType === "adjust" && (
                <>
                  <p style={{ marginBottom: "8px" }}>
                    {t("branches.single")}: {getBranchName(selectedActivity.branchId)}
                  </p>

                  <p style={{ marginBottom: "8px" }}>
                    {(selectedActivity.adjustType === "increase"
                      ? t("operations.increase")
                      : t("operations.decrease"))}
                  </p>

                  {selectedActivity.reason && (
                    <p style={{ marginBottom: "8px" }}>
                      {t("operations.reason")}: {selectedActivity.reason}
                    </p>
                  )}
                </>
              )}

              <p style={{ marginBottom: "8px" }}>
                <strong>{t("common.qty")}:</strong> {formatInteger(selectedActivity.qty, lang)}
              </p>

              <p style={{ marginBottom: "8px" }}>
                <strong>{t("users.title")}:</strong> {selectedActivity.user}
              </p>

              <div style={{ display: "flex", gap: "10px", marginTop: "15px" }}>
                <button
                  onClick={() => {
  setSelectedActivity(null);
  setIsEditing(false);
  setEditData(null);
}}
                  style={{
                    flex: 1,
                    padding: "12px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#e5e7eb",
                    cursor: "pointer"
                  }}
                >
                  {t("common.close")}
                </button>

                <AsyncActionButton
                  onClick={handleUndo}
                  disabled={selectedActivity.reversed}
                  style={{
                    flex: 1,
                    padding: "12px",
                    borderRadius: "10px",
                    border: "none",
                    background: COLORS.danger,
                    color: "#fff",
                    cursor: "pointer"
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7 }}><RotateCcw size={16} />{t("operations.reverse")}</span>
                </AsyncActionButton>

              </div>

              <button
                onClick={() => {
                  setEditData({ ...selectedActivity });
                  setIsEditing(true);
                }}
                disabled={selectedActivity.reversed}
                style={{
                  marginTop: "10px",
                  width: "100%",
                  padding: "12px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#f59e0b",
                  color: "#fff",
                  cursor: "pointer"
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7 }}><Pencil size={16} />{t("common.edit")}</span>
              </button>
              {isEditing && editData && (
                <div style={{ marginTop: "15px", display: "flex", flexDirection: "column", gap: "10px" }}>

                  <input
                    type="number"
                    value={editData.qty}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val > 0) {
                        setEditData(prev => ({ ...prev, qty: val }));
                      }
                    }}
                    placeholder={t("operations.quantity")}
                    style={{ padding: "10px", borderRadius: "8px", border: "1px solid #ddd" }}
                  />
                  {editData.actionType === "adjust" && (
    <div
      style={{
        padding: "10px",
        borderRadius: "8px",
        background: "#f3f4f6"
      }}
    >
      {editData.adjustType === "increase"
        ? "+ Increase"
        : "− Decrease"}
    </div>
  )}
                  <AsyncActionButton
                    onClick={handleEditSave}
                    style={{
                      padding: "12px",
                      borderRadius: "10px",
                      border: "none",
                      background: COLORS.primary,
                      color: "#fff"
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7 }}><Save size={16} />{t("common.save")}</span>
                  </AsyncActionButton>
                </div>

              )}
            </div>
          </div>

        )}
      </>
    );
  }
