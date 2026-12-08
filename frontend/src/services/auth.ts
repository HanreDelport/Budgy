import { apiFetch } from "./api";
import { tokenStorage } from "./tokenStorage";

export interface User {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export function register(data: { email: string; name: string; password: string }) {
  return apiFetch<User>("/auth/register", { method: "POST", body: JSON.stringify(data) }, false);
}

export async function login(email: string, password: string): Promise<void> {
  // The backend uses OAuth2's form format, with the email in the "username" field
  const body = new URLSearchParams({ username: email, password: password });
  const tokens = await apiFetch<TokenResponse>("/auth/login", { method: "POST", body }, false);
  tokenStorage.set(tokens.access_token, tokens.refresh_token);
}

export const getMe = () => apiFetch<User>("/auth/me");

export function logout(): void {
  tokenStorage.clear();
}