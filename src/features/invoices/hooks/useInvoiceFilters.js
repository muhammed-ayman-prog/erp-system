import { useMemo } from "react";
import {
  isFullyRefunded,
} from "../utils/invoiceHelpers";
import { invoiceMatchesSearch } from "../utils/invoiceItemSearch.js";
import {
  isDateInRange,
} from "../../../utils/dateFilter";

export default function useInvoiceFilters({
  sales,

  searchKey,

  selectedSeller,
  paymentFilter,
  invoiceStatusFilter,

  fromDate,
  toDate,

  branchFilter,
  showBranchFilter,
  t,
}) {
  const sellers = useMemo(() => {
    const list = sales
      .map(
        (s) =>
          s.employeeName ||
          s.items?.find((i) => i.employeeName)?.employeeName
      )
      .filter(Boolean);

    return [...new Set(list)];
  }, [sales]);

  const filteredInvoices = useMemo(() => {
    return sales.filter((s) => {
      const matchSearch = invoiceMatchesSearch(s, searchKey, t);

      const matchSales =
        selectedSeller === "all" ||
        s.employeeName === selectedSeller ||
        s.items?.some(
          (i) => i.employeeName === selectedSeller
        );

      const matchPayment =
        paymentFilter === "all" ||
        (s.paymentMethod || "cash")
          .toLowerCase() === paymentFilter;
      const matchBranch =
        !showBranchFilter ||
        branchFilter === "all" ||
        s.branchId === branchFilter;

      const refundedQty =
        s.refundedQty || 0;

      const refundedMl = s.refundedMl || 0;
      const exchangedQty = Math.min(refundedQty, Number(s.exchangedQty || 0));
      const exchangedMl = Math.min(refundedMl, Number(s.exchangedMl || 0));
      const hasExchange = exchangedQty > 0 || exchangedMl > 0;

      const totalProducts =
        s.items
          ?.filter(
            (i) =>
              (i.containerType || "")
                .toLowerCase() !== "oil"
          )
          .reduce(
            (sum, i) => sum + i.qty,
            0
          ) || 0;

      const totalMl =
        s.items
          ?.filter(
            (i) =>
              (i.containerType || "")
                .toLowerCase() === "oil"
          )
          .reduce(
            (sum, i) =>
              sum + Number(i.selectedMl ?? (i.oilQty || 0) * (i.qty || 0)),
            0
          ) || 0;

      const fullyRefunded =
        isFullyRefunded(
          refundedQty,
          refundedMl,
          totalProducts,
          totalMl
        );

      let matchStatus = true;

      switch (invoiceStatusFilter) {
        case "completed":
          matchStatus =
            !(["cancelled", "canceled"].includes(String(s.status || "").toLowerCase())) &&
            !fullyRefunded &&
            refundedQty === 0 &&
            refundedMl === 0;
          break;

        case "partial":
          matchStatus = (refundedQty > 0 || refundedMl > 0) && !fullyRefunded;
          break;

        case "refunded":
          matchStatus = fullyRefunded && !hasExchange;
          break;

        case "exchanged":
          matchStatus = hasExchange;
          break;

        case "cancelled":
          matchStatus =
            s.status === "cancelled";
          break;

        default:
          matchStatus = true;
      }

      const matchDate = isDateInRange(
        s.businessDate || s.saleDate || s.createdAt,
        fromDate,
        toDate
      );

      return (
        matchSearch &&
        matchSales &&
        matchPayment &&
        matchBranch &&
        matchStatus &&
        matchDate
      );
    });
  }, [
      sales,
      searchKey,
      selectedSeller,
      paymentFilter,
      invoiceStatusFilter,
      fromDate,
      toDate,
      branchFilter,
      showBranchFilter,
      t,
    ]);

  return {
    sellers,
    filteredInvoices,
  };
}