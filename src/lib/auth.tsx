"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { AuthResponse, LoginInput, Me, PermissionKey, RegisterInput } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { api, ApiError, refreshAccessToken, session } from "./api";

interface AuthState {
  me: Me | null;
  loading: boolean;
  login(input: LoginInput): Promise<Me>;
  register(input: RegisterInput): Promise<Me>;
  /** Rejects if the server didn't confirm: the refresh cookie may still sign this user back in. */
  logout(): Promise<void>;
  reload(): Promise<void>;
  /** Holds the permission in at least one store (for showing navigation and buttons). */
  can(permission: PermissionKey): boolean;
  /** Holds the permission for this store, or organization-wide when storeId is omitted. */
  canIn(permission: PermissionKey, storeId?: string | null): boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const signedIn = useCallback((res: AuthResponse) => {
    session.setToken(res.accessToken);
    setMe(res.me);
    return res.me;
  }, []);

  useEffect(() => {
    session.onExpired(() => {
      session.setToken(null);
      setMe(null);
      queryClient.clear();
    });
    // Restore the session from the refresh cookie.
    refreshAccessToken()
      .then(async (ok) => (ok ? setMe(await api<Me>("/me")) : undefined))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [queryClient]);

  const value = useMemo<AuthState>(() => {
    const scope = (p: PermissionKey) => me?.permissions[p];
    return {
      me,
      loading,
      login: async (input) => signedIn(await api<AuthResponse>("/auth/login", { method: "POST", body: input })),
      register: async (input) => signedIn(await api<AuthResponse>("/auth/register", { method: "POST", body: input })),
      logout: async () => {
        try {
          await api("/auth/logout", { method: "POST" });
        } catch (e) {
          // A 401 means the session is already gone; anything else (offline, 5xx) leaves the cookie in place.
          if (!(e instanceof ApiError && e.status === 401)) throw e;
        }
        session.setToken(null);
        setMe(null);
        queryClient.clear();
      },
      reload: async () => setMe(await api<Me>("/me")),
      can: (p) => {
        const s = scope(p);
        return s === "ALL" || (Array.isArray(s) && s.length > 0);
      },
      canIn: (p, storeId) => {
        const s = scope(p);
        return s === "ALL" || (!!storeId && Array.isArray(s) && s.includes(storeId));
      },
    };
  }, [me, loading, signedIn, queryClient]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}

/** Signs out and goes to /login; if the server can't be reached, says so and stays put. */
export function useSignOut() {
  const { logout } = useAuth();
  const router = useRouter();
  return async () => {
    try {
      await logout();
    } catch {
      toast.error("Couldn’t sign out. Check the connection and try again.");
      return;
    }
    router.replace("/login");
  };
}
