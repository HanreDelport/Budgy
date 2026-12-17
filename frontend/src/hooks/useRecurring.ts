import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import * as recurringService from "../services/recurring";
import type { RecurringDetails } from "../services/recurring";
import { accountKeys } from "./useAccounts";
import { budgetKeys } from "./useBudgets";
import { dashboardKeys } from "./useDashboard";
import { transactionKeys } from "./useTransactions";

export const recurringKeys = { all: ["recurring"] as const };

// Anything that can create transactions affects all of these
async function refreshAfterRecurring(queryClient: QueryClient) {
  const keys = [
    recurringKeys.all,
    transactionKeys.all,
    accountKeys.all,
    dashboardKeys.all,
    budgetKeys.all,
  ];
  // cancel first, so a request that started before the change can't count as fresh
  await Promise.all(keys.map((queryKey) => queryClient.cancelQueries({ queryKey })));
  await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

// Runs once per login/app load. A query (not an effect), so StrictMode can't fire it twice
export function useGenerateDue(enabled: boolean) {
  const queryClient = useQueryClient();
  useQuery({
    queryKey: ["generate-due"],
    queryFn: async () => {
      const result = await recurringService.generateDue();
      if (result.created > 0) await refreshAfterRecurring(queryClient);
      return result;
    },
    enabled,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

export function useRecurring() {
  return useQuery({ queryKey: recurringKeys.all, queryFn: recurringService.listRecurring });
}

function useRecurringMutation<TVars>(fn: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => refreshAfterRecurring(queryClient),
  });
}

export const useCreateRecurring = () => useRecurringMutation(recurringService.createRecurring);

export const useUpdateRecurring = () =>
  useRecurringMutation((v: { id: string; data: RecurringDetails }) =>
    recurringService.updateRecurringDetails(v.id, v.data)
  );

export const usePauseRecurring = () => useRecurringMutation(recurringService.pauseRecurring);

export const useResumeRecurring = () => useRecurringMutation(recurringService.resumeRecurring);

export const useDeleteRecurring = () => useRecurringMutation(recurringService.deleteRecurring);