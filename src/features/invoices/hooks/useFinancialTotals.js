import { isInvoiceCancellationRecord } from "../../../utils/invoiceCancellation";
import { getReturnAmount } from "../../../utils/returnAmount.js";
import { isExchangeReplacementSale, isExchangeReturnRecord, getExchangeSettlementAmounts, summarizeExchangeRecords } from "../../../utils/exchangeRecords.js";


import { useMemo } from "react";

export default function useFinancialTotals({
  sales = [],
  returns = [],
  exchanges,
}) {
  return useMemo(() => {
    let salesTotal = 0;

    let cashSales = 0;
    let visaSales = 0;
    let instapaySales = 0;

    let refundTotal = 0;

    let refundCash = 0;
    let refundVisa = 0;
    let refundInstapay = 0;

    // Exchange source/return and replacement-sale documents stay persisted for
    // audit and stock history, but are summarized separately from ordinary sales
    // and cash refunds.
    const exchangeSales = sales.filter(isExchangeReplacementSale);
    const exchangeReturns = returns.filter(isExchangeReturnRecord);
    const ordinarySales = sales.filter((sale) => !isExchangeReplacementSale(sale));
    const ordinaryReturns = returns.filter((refund) => (
      !isExchangeReturnRecord(refund) &&
      refund?.status !== "reversed" &&
      refund?.isReversed !== true
    ));

    // Prefer the canonical `exchanges` collection. The linked sale/return rows
    // are operational records and can be independently filtered by invoice UI
    // filters; deriving both sides from those lists caused missing replacement
    // values and cash settlement amounts in exchange summaries.
    let exchangeSummary;
    if (Array.isArray(exchanges)) {
      exchangeSummary = summarizeExchangeRecords(exchanges);
    } else {
      const exchangeReturnCredit = exchangeReturns.reduce(
        (sum, refund) => sum + getReturnAmount(refund),
        0
      );
      const exchangeReplacementValue = exchangeSales.reduce(
        (sum, sale) => sum + Math.max(0, Number(sale.total || sale.finalTotal || sale.netTotal || 0) || 0),
        0
      );
      const exchangeCash = exchangeSales.reduce((totals, sale) => {
        const settlement = getExchangeSettlementAmounts(sale);
        totals.cashIn += settlement.cashIn;
        totals.cashOut += settlement.cashOut;
        Object.keys(totals.cashInByMethod).forEach((method) => {
          totals.cashInByMethod[method] += settlement.cashInByMethod[method];
          totals.cashOutByMethod[method] += settlement.cashOutByMethod[method];
        });
        return totals;
      }, {
        cashIn: 0,
        cashOut: 0,
        cashInByMethod: { cash: 0, visa: 0, instapay: 0 },
        cashOutByMethod: { cash: 0, visa: 0, instapay: 0 },
      });
      const exchangeIds = new Set([
        ...exchangeSales.map((sale) => sale.exchangeId).filter(Boolean),
        ...exchangeReturns.map((refund) => refund.exchangeId).filter(Boolean),
      ]);
      exchangeSummary = {
        count: exchangeIds.size,
        returnCredit: exchangeReturnCredit,
        replacementValue: exchangeReplacementValue,
        cashIn: exchangeCash.cashIn,
        cashOut: exchangeCash.cashOut,
        cashInByMethod: exchangeCash.cashInByMethod,
        cashOutByMethod: exchangeCash.cashOutByMethod,
      };
    }
    const exchangeReturnCredit = exchangeSummary.returnCredit;
    const exchangeReplacementValue = exchangeSummary.replacementValue;
    const exchangeCash = {
      cashIn: exchangeSummary.cashIn,
      cashOut: exchangeSummary.cashOut,
      cashInByMethod: exchangeSummary.cashInByMethod || { cash: 0, visa: 0, instapay: 0 },
      cashOutByMethod: exchangeSummary.cashOutByMethod || { cash: 0, visa: 0, instapay: 0 },
    };
    const exchangeNetAmount = exchangeReplacementValue - exchangeReturnCredit;

    // ==============================
    // ORDINARY SALES
    // ==============================

    ordinarySales.forEach((sale) => {
      if (sale.status === "cancelled") return;

      const amount = Number(sale.total || 0);

      salesTotal += amount;

      // New invoices: split or single payments
      if (
        Array.isArray(sale.payments) &&
        sale.payments.length > 0
      ) {
        sale.payments.forEach((payment) => {
          const method = String(
            payment.method || ""
          ).toLowerCase();

          const paymentAmount = Number(
            payment.amount || 0
          );

          if (
            !Number.isFinite(paymentAmount) ||
            paymentAmount < 0
          ) {
            return;
          }

          switch (method) {
            case "cash":
              cashSales += paymentAmount;
              break;

            case "visa":
              visaSales += paymentAmount;
              break;

            case "instapay":
              instapaySales += paymentAmount;
              break;

            default:
              break;
          }
        });

      } else {
        // Backward compatibility: old invoices
        switch (
          String(
            sale.paymentMethod || "cash"
          ).toLowerCase()
        ) {
          case "cash":
            cashSales += amount;
            break;

          case "visa":
            visaSales += amount;
            break;

          case "instapay":
            instapaySales += amount;
            break;

          default:
            break;
        }
      }
    });

    // ==============================
    // ORDINARY CASH REFUNDS
    // ==============================

    ordinaryReturns.forEach((refund) => {
      // Invoice cancellations reverse a sale; they are not merchandise returns.
      if (isInvoiceCancellationRecord(refund)) return;

      const amount = getReturnAmount(refund);
      refundTotal += amount;

      switch (
        String(
          refund.refundPaymentMethod || "cash"
        ).toLowerCase()
      ) {
        case "cash":
          refundCash += amount;
          break;

        case "visa":
          refundVisa += amount;
          break;

        case "instapay":
          refundInstapay += amount;
          break;

        default:
          break;
      }
    });

    // Net exchange value is the incremental sales value after applying the
    // returned merchandise credit. Count it once; never add the full replacement
    // invoice value to ordinary sales, which would double-count the exchanged credit.
    salesTotal += exchangeNetAmount;
    cashSales += exchangeCash.cashInByMethod.cash - exchangeCash.cashOutByMethod.cash;
    visaSales += exchangeCash.cashInByMethod.visa - exchangeCash.cashOutByMethod.visa;
    instapaySales += exchangeCash.cashInByMethod.instapay - exchangeCash.cashOutByMethod.instapay;

    return {
      salesTotal,

      cashSales,
      visaSales,
      instapaySales,

      refundTotal,

      refundCash,
      refundVisa,
      refundInstapay,

      exchangeCount: exchangeSummary.count,
      exchangeReturnCredit,
      exchangeReplacementValue,
      exchangeCashIn: exchangeCash.cashIn,
      exchangeCashOut: exchangeCash.cashOut,
      exchangeCashInByMethod: exchangeCash.cashInByMethod,
      exchangeCashOutByMethod: exchangeCash.cashOutByMethod,
      exchangeNetAmount,
      netRevenue: salesTotal - refundTotal,
    };
  }, [sales, returns, exchanges]);
}
