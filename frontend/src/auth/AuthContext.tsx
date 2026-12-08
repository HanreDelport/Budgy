import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import * as authService from "../services/auth";
import type { User } from "../services/auth";
import { tokenStorage } from "../services/tokenStorage";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  // Only "loading" if there's a stored session to restore
  const [isLoading, setIsLoading] = useState(() => tokenStorage.getRefresh() !== null);

  // Restore the session on page load
  useEffect(() => {
    if (!tokenStorage.getRefresh()) return;
    authService
      .getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  // api.ts fires this event when a token refresh fails
  useEffect(() => {
    const onForcedLogout = () => {
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener("auth:logout", onForcedLogout);
    return () => window.removeEventListener("auth:logout", onForcedLogout);
  }, [queryClient]);

  const login = useCallback(async (email: string, password: string) => {
    await authService.login(email, password);
    setUser(await authService.getMe());
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      await authService.register({ name, email, password });
      await login(email, password);
    },
    [login]
  );

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
    queryClient.clear(); // so the next user never sees cached data
  }, [queryClient]);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}