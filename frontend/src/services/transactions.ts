import { apiFetch } from "./api";

export type TransactionType = "income" | "expense" | "transfer" | "reconciliation";

export interface Transaction {
  id: string;
  account_id: string;
  category_id: string | null; // null = uncategorised
  amount: string; // always positive; the type decides the sign
  type: TransactionType;
  date: string; // YYYY-MM-DD
  note: string | null;
  created_at: string;
}

export interface TransactionFilters {
  account_id?: string;
  category_id?: string;
  type?: TransactionType;
  date_from?: string;
  date_to?: string;
}

export function listTransactions(filters: TransactionFilters, limit: number, offset: number) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  return apiFetch<Transaction[]>(`/transactions?${params}`);
}

export interface TransactionInput {
  account_id: string;
  category_id: string | null;
  amount: string;
  type: "income" | "expense";
  date: string;
  note: string | null;
}

export const createTransaction = (data: TransactionInput) =>
  apiFetch<Transaction>("/transactions", { method: "POST", body: JSON.stringify(data) });

export const updateTransactionDetails = (id: string, data: TransactionInput) =>
  apiFetch<Transaction>(`/transactions/${id}/details`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

export const deleteTransaction = (id: string) =>
  apiFetch<void>(`/transactions/${id}`, { method: "DELETE" });