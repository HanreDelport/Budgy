import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as transactionsService from "../services/transactions";
import type { TransactionFilters, TransactionInput } from "../services/transactions";
import { accountKeys } from "./useAccounts";
import { dashboardKeys } from "./useDashboard";
import { budgetKeys } from "./useBudgets";

export const PAGE_SIZE = 20;

export const transactionKeys = { all: ["transactions"] as const };

export function useTransactions(filters: TransactionFilters, page: number) {
  return useQuery({
    queryKey: [...transactionKeys.all, filters, page],
    // one extra row tells us whether a next page exists
    queryFn: () =>
      transactionsService.listTransactions(filters, PAGE_SIZE + 1, page * PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
}

// Transactions change account balances, so refresh both lists
function useTransactionMutation<TVars>(fn: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
        queryClient.invalidateQueries({ queryKey: accountKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),      
        queryClient.invalidateQueries({ queryKey: budgetKeys.all }),  
      ]),
  });
}

export const useCreateTransaction = () =>
  useTransactionMutation(transactionsService.createTransaction);

export const useUpdateTransaction = () =>
  useTransactionMutation((v: { id: string; data: TransactionInput }) =>
    transactionsService.updateTransactionDetails(v.id, v.data)
  );

export const useDeleteTransaction = () =>
  useTransactionMutation(transactionsService.deleteTransaction);