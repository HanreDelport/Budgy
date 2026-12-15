import { apiFetch } from "./api";

export interface OverallBudget {
  month: string;
  amount: string | null; // null = no budget set
  spent: string;
  remaining: string | null; // negative when over budget
  percent_used: string | null;
  over_budget: boolean;
}

export const getOverallBudget = (month: string) =>
  apiFetch<OverallBudget>(`/budgets/overall/${month}`);

export const setOverallBudget = (month: string, amount: string) =>
  apiFetch<OverallBudget>(`/budgets/overall/${month}`, {
    method: "PUT",
    body: JSON.stringify({ amount }),
  });

export const removeOverallBudget = (month: string) =>
  apiFetch<void>(`/budgets/overall/${month}`, { method: "DELETE" });

export interface CategoryBudget {
  category_id: string;
  name: string;
  color: string;
  amount: string;
  spent: string;
  remaining: string; // negative when over budget
  percent_used: string;
  over_budget: boolean;
}

export interface Unallocated {
  amount: string; // overall - allocated
  spent: string; // spending outside budgeted categories
  remaining: string;
  percent_used: string | null; // null when amount is 0
  over_budget: boolean;
}

export interface BudgetsOverview {
  month: string;
  overall: OverallBudget;
  categories: CategoryBudget[];
  allocated: string;
  unallocated: Unallocated | null;
  notice: string | null; // set when the overall was created/raised automatically
}

export const getBudgets = (month: string) => apiFetch<BudgetsOverview>(`/budgets/${month}`);

export const setCategoryBudget = (month: string, categoryId: string, amount: string) =>
  apiFetch<BudgetsOverview>(`/budgets/category/${month}/${categoryId}`, {
    method: "PUT",
    body: JSON.stringify({ amount }),
  });

export const removeCategoryBudget = (month: string, categoryId: string) =>
  apiFetch<void>(`/budgets/category/${month}/${categoryId}`, { method: "DELETE" });