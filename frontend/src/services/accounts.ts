import { apiFetch } from "./api";

export type AccountType = "checking" | "savings" | "wallet" | "credit" | "other";

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  starting_balance: string; // money arrives as strings, never floats
  balance: string;
  created_at: string;
}

export const listAccounts = () => apiFetch<Account[]>("/accounts");

export interface AccountCreate {
  name: string;
  type: AccountType;
  starting_balance: string;
}

export const createAccount = (data: AccountCreate) =>
  apiFetch<Account>("/accounts", { method: "POST", body: JSON.stringify(data) });

export const updateAccountDetails = (id: string, data: { name: string; type: AccountType }) =>
  apiFetch<Account>(`/accounts/${id}/details`, { method: "PUT", body: JSON.stringify(data) });

export const reconcileAccount = (id: string, balance: string) =>
  apiFetch<Account>(`/accounts/${id}/reconcile`, {
    method: "POST",
    body: JSON.stringify({ balance }),
  });

export const deleteAccount = (id: string) =>
  apiFetch<void>(`/accounts/${id}`, { method: "DELETE" });