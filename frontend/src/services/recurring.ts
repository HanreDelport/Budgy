import { apiFetch } from "./api";

export interface Recurring {
  id: string;
  account_id: string;
  category_id: string | null;
  amount: string;
  type: "income" | "expense";
  frequency: "monthly";
  day_of_month: number;
  start_date: string;
  end_date: string | null;
  active: boolean;
  next_due_date: string;
  note: string | null;
  created_at: string;
}

export interface RecurringDetails {
  account_id: string;
  category_id: string | null;
  amount: string;
  type: "income" | "expense";
  day_of_month: number;
  end_date: string | null;
  note: string | null;
}

export interface RecurringInput extends RecurringDetails {
  start_date: string; // only set on create
}

export const listRecurring = () => apiFetch<Recurring[]>("/recurring");

export const createRecurring = (data: RecurringInput) =>
  apiFetch<Recurring>("/recurring", { method: "POST", body: JSON.stringify(data) });

export const updateRecurringDetails = (id: string, data: RecurringDetails) =>
  apiFetch<Recurring>(`/recurring/${id}/details`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

export const pauseRecurring = (id: string) =>
  apiFetch<Recurring>(`/recurring/${id}/pause`, { method: "POST" });

export const resumeRecurring = (id: string) =>
  apiFetch<Recurring>(`/recurring/${id}/resume`, { method: "POST" });

export const deleteRecurring = (id: string) =>
  apiFetch<void>(`/recurring/${id}`, { method: "DELETE" });

export const generateDue = () =>
  apiFetch<{ created: number }>("/recurring/generate-due", { method: "POST" });