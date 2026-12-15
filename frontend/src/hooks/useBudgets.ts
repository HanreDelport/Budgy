import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as budgetsService from "../services/budgets";

export const budgetKeys = { all: ["budgets"] as const };

export function useOverallBudget(month: string) {
  return useQuery({
    queryKey: [...budgetKeys.all, "overall", month],
    queryFn: () => budgetsService.getOverallBudget(month),
  });
}

function useBudgetMutation<TVars>(fn: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: budgetKeys.all }),
  });
}

export const useSetOverallBudget = () =>
  useBudgetMutation((v: { month: string; amount: string }) =>
    budgetsService.setOverallBudget(v.month, v.amount)
  );

export const useRemoveOverallBudget = () =>
  useBudgetMutation((month: string) => budgetsService.removeOverallBudget(month));

export function useBudgets(month: string) {
  return useQuery({
    queryKey: [...budgetKeys.all, "overview", month],
    queryFn: () => budgetsService.getBudgets(month),
  });
}