
import api from "./api";

interface LoginCredentials {
  email: string;
  password: string;
}

interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export async function loginUser(
  credentials: LoginCredentials
): Promise<LoginResponse> {
  const response = await api.post<LoginResponse>(
    "/auth/login",
    credentials
  );

  const data = response.data;

  localStorage.setItem(
    "lifecycle_access_token",
    data.access_token
  );

  localStorage.setItem(
    "lifecycle_token_expiry",
    String(Date.now() + data.expires_in * 1000)
  );

  return data;
}

export function logoutUser() {
  localStorage.removeItem("lifecycle_access_token");
  localStorage.removeItem("lifecycle_token_expiry");
}

export function isAuthenticated(): boolean {
  if (typeof window === "undefined") return false;

  const token = localStorage.getItem("lifecycle_access_token");
  const expiry = localStorage.getItem("lifecycle_token_expiry");

  if (!token || !expiry) return false;

  if (Date.now() >= Number(expiry)) {
    logoutUser();
    return false;
  }

  return true;
}
