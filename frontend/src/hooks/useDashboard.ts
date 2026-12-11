import { useQuery } from "@tanstack/react-query";
import * as dashboardService from "../services/dashboard";

export const dashboardKeys = { all: ["dashboard"] as const };

export function useNetWorth() {
  return useQuery({
    queryKey: [...dashboardKeys.all, "net-worth"],
    queryFn: dashboardService.getNetWorth,
  });
}

export function useSpendingByCategory(dateFrom?: string, dateTo?: string) {
  return useQuery({
    queryKey: [...dashboardKeys.all, "spending", dateFrom, dateTo],
    queryFn: () => dashboardService.getSpendingByCategory(dateFrom, dateTo),
  });
}