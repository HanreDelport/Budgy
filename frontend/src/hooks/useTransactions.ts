import { keepPreviousData, useQuery } from "@tanstack/react-query";
import * as transactionsService from "../services/transactions";
import type { TransactionFilters } from "../services/transactions";

export const PAGE_SIZE = 20;

export const transactionKeys = { all: ["transactions"] as const };

export function useTransactions(filters: TransactionFilters, page: number) {
  return useQuery({
    queryKey: [...transactionKeys.all, filters, page],
    // one extra row tells us whether a next page exists
    queryFn: () =>
      transactionsService.listTransactions(filters, PAGE_SIZE + 1, page * PAGE_SIZE),
    placeholderData: keepPreviousData, // old rows stay visible while the next page loads
  });
}