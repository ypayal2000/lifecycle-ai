
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { loginUser, logoutUser } from "@/lib/auth";

export type UserRole = "HR_ADMIN" | "MANAGER" | "IT_ADMIN";

export interface CurrentUser {
  id: number;
  email: string;
  role: UserRole;
  employee_id: number | null;
  is_active: boolean;
}

interface AuthContextType {
  user: CurrentUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();

  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("lifecycle_access_token")
        : null;

    if (!token) {
      setUser(null);
      return;
    }

    try {
      const response = await api.get<CurrentUser>("/auth/me");
      setUser(response.data);
    } catch {
      logoutUser();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initializeAuth() {
      try {
        await refreshUser();
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    initializeAuth();

    return () => {
      active = false;
    };
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
  await loginUser({ email, password });
  await refreshUser();
};

  const logout = () => {
    logoutUser();
    setUser(null);
    router.replace("/login");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }

  return context;
}
