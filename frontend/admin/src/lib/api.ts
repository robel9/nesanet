const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8200/api";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("nesanet_admin_access");
}

export function setAuthTokens(access: string, refresh: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("nesanet_admin_access", access);
  window.localStorage.setItem("nesanet_admin_refresh", refresh);
}

export function clearAuthTokens() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("nesanet_admin_access");
  window.localStorage.removeItem("nesanet_admin_refresh");
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const token = getAccessToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers, cache: "no-store" });

  if (res.status === 401 && typeof window !== "undefined") {
    const refresh = window.localStorage.getItem("nesanet_admin_refresh");
    if (refresh && !path.includes("/auth/refresh/")) {
      const refRes = await fetch(`${API_URL}/auth/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });
      if (refRes.ok) {
        const refData = await refRes.json();
        window.localStorage.setItem("nesanet_admin_access", refData.access);
        headers["Authorization"] = `Bearer ${refData.access}`;
        const retry = await fetch(`${API_URL}${path}`, { ...options, headers, cache: "no-store" });
        if (!retry.ok) {
          const err = await retry.json().catch(() => ({ detail: retry.statusText }));
          throw new Error(extractErrorMessage(err));
        }
        return retry.status === 204 ? (null as T) : retry.json();
      } else {
        clearAuthTokens();
      }
    }
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(extractErrorMessage(err));
  }
  return res.status === 204 ? (null as T) : res.json();
}

function extractErrorMessage(err: any): string {
  if (!err) return "Request failed";
  if (typeof err === "string") return err;
  if (err.detail) return err.detail;
  const firstKey = Object.keys(err)[0];
  if (firstKey) {
    const val = err[firstKey];
    if (Array.isArray(val)) return `${firstKey}: ${val[0]}`;
    if (typeof val === "string") return `${firstKey}: ${val}`;
  }
  return "Request failed";
}

export function getApiUrl() {
  return API_URL;
}
