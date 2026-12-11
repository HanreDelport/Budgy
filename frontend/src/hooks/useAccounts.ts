import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { transactionKeys } from "./useTransactions";
import { dashboardKeys } from "./useDashboard";
import * as accountsService from "../services/accounts";

export const accountKeys = { all: ["accounts"] as const };

export function useAccounts() {
  return useQuery({ queryKey: accountKeys.all, queryFn: accountsService.listAccounts });
}

// Every write refetches the list, so balances always come from the backend
function useAccountMutation<TVars>(fn: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: accountKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ]),
  });
}

export const useCreateAccount = () => useAccountMutation(accountsService.createAccount);

export const useUpdateAccountDetails = () =>
  useAccountMutation(
    (v: { id: string; name: string; type: accountsService.AccountType }) =>
      accountsService.updateAccountDetails(v.id, { name: v.name, type: v.type })
  );

export function useReconcileAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; balance: string }) =>
      accountsService.reconcileAccount(v.id, v.balance),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: accountKeys.all }),
        queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ]),
  });
}

export const useDeleteAccount = () => useAccountMutation(accountsService.deleteAccount);