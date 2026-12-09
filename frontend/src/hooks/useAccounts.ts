import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.all }),
  });
}

export const useCreateAccount = () => useAccountMutation(accountsService.createAccount);

export const useUpdateAccountDetails = () =>
  useAccountMutation(
    (v: { id: string; name: string; type: accountsService.AccountType }) =>
      accountsService.updateAccountDetails(v.id, { name: v.name, type: v.type })
  );

export const useSetStartingBalance = () =>
  useAccountMutation((v: { id: string; starting_balance: string }) =>
    accountsService.setStartingBalance(v.id, v.starting_balance)
  );

export const useDeleteAccount = () => useAccountMutation(accountsService.deleteAccount);