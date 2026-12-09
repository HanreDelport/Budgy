import { tokenStorage } from "./tokenStorage";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    tokenStorage.set(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

// Simultaneous 401s share a single refresh call
function refreshOnce(): Promise<boolean> {
  refreshPromise ??= refreshTokens().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

function request(path: string, options: RequestInit): Promise<Response> {
  const headers = new Headers(options.headers);
  if (typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = tokenStorage.getAccess();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${API_URL}${path}`, { ...options, headers });
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  let res = await request(path, options);

  if (res.status === 401 && retryOn401 && tokenStorage.getRefresh()) {
    if (await refreshOnce()) {
      res = await request(path, options);
    } else {
      tokenStorage.clear();
      window.dispatchEvent(new Event("auth:logout"));
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") {
        message = body.detail;
      } else if (Array.isArray(body.detail)) {
        message = body.detail.map((d: { msg: string }) => d.msg).join(", ");
      }
    } catch {
      /* body wasn't JSON, keep generic message */
    }
    throw new ApiError(res.status, message);
  }
  
  if (res.status === 204) return undefined as T;
  
  return res.json() as Promise<T>;
}