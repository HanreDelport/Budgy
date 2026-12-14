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