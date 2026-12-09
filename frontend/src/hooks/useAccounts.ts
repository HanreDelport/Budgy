import { useQuery } from "@tanstack/react-query";
import { listAccounts } from "../services/accounts";

export const accountKeys = { all: ["accounts"] as const };

export function useAccounts() {
  return useQuery({ queryKey: accountKeys.all, queryFn: listAccounts });
}