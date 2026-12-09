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