import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as categoriesService from "../services/categories";
import { dashboardKeys } from "./useDashboard";
import { transactionKeys } from "./useTransactions";
import { budgetKeys } from "./useBudgets";

export const categoryKeys = { all: ["categories"] as const };

export function useCategories() {
  return useQuery({ queryKey: categoryKeys.all, queryFn: categoriesService.listCategories });
}

function useCategoryMutation<TVars>(fn: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
        queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
        queryClient.invalidateQueries({ queryKey: budgetKeys.all }),
      ]),
  });
}

export const useCreateCategory = () => useCategoryMutation(categoriesService.createCategory);

export const useUpdateCategoryDetails = () =>
  useCategoryMutation((v: { id: string; name: string; color: string; icon: string }) =>
    categoriesService.updateCategoryDetails(v.id, {
      name: v.name,
      color: v.color,
      icon: v.icon,
    })
  );

export const useDeleteCategory = () => useCategoryMutation(categoriesService.deleteCategory);