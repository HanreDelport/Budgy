import { apiFetch } from "./api";

export interface NetWorth {
  net_worth: string;
}

export interface CategorySpending {
  category_id: string | null; // null = uncategorised
  name: string;
  color: string;
  total: string;
}

export const getNetWorth = () => apiFetch<NetWorth>("/dashboard/net-worth");

export const getSpendingByCategory = (dateFrom?: string, dateTo?: string) => {
  const params = new URLSearchParams();
  if (dateFrom) params.set("date_from", dateFrom);
  if (dateTo) params.set("date_to", dateTo);
  return apiFetch<CategorySpending[]>(`/dashboard/spending-by-category?${params}`);
};