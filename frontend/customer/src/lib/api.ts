const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8200/api";

export function getCartSessionKey(): string {
  if (typeof window === "undefined") return "";
  let key = window.sessionStorage.getItem("nesanet_cart_session");
  if (!key) {
    key = window.localStorage.getItem("nesanet_cart_session_id") || "";
    if (!key) {
      key = typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, "")
        : Math.random().toString(36).slice(2) + Date.now().toString(36);
      window.localStorage.setItem("nesanet_cart_session_id", key);
    }
    window.sessionStorage.setItem("nesanet_cart_session", key);
  }
  return key;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("nesanet_customer_access");
}

export function setAuthTokens(access: string, refresh: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("nesanet_customer_access", access);
  window.localStorage.setItem("nesanet_customer_refresh", refresh);
}

export function clearAuthTokens() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("nesanet_customer_access");
  window.localStorage.removeItem("nesanet_customer_refresh");
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers: customHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    ...(customHeaders as Record<string, string>),
  };

  if (rest.body && !(rest.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (path.startsWith("/cart/") || path.startsWith("/orders/")) {
    const cartSession = getCartSessionKey();
    if (cartSession) {
      headers["X-Cart-Session"] = cartSession;
    }
  }

  const token = getAccessToken();
  if (token && (auth || path.startsWith("/auth/") || path.startsWith("/account/") || path.startsWith("/addresses/") || path.startsWith("/cart/") || path.startsWith("/orders/"))) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers,
    cache: "no-store",
  });

  if (res.status === 401 && typeof window !== "undefined") {
    const refresh = window.localStorage.getItem("nesanet_customer_refresh");
    if (refresh && !path.includes("/auth/refresh/")) {
      const refRes = await fetch(`${API_URL}/auth/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });
      if (refRes.ok) {
        const refData = await refRes.json();
        window.localStorage.setItem("nesanet_customer_access", refData.access);
        headers["Authorization"] = `Bearer ${refData.access}`;
        const retry = await fetch(`${API_URL}${path}`, { ...rest, headers, cache: "no-store" });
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
  return "An unexpected error occurred.";
}
