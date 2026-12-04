import { apiFetch } from "./api";

export interface HealthResponse {
  status: string;
}

export const getHealth = () => apiFetch<HealthResponse>("/health");