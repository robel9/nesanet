"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, clearAuthTokens, getAccessToken, setAuthTokens } from "@/lib/api";
import type { Cart, StoreSettings } from "@/lib/types";

interface UserInfo {
  id: number;
  username: string;
  phone_number: string | null;
  email: string | null;
  full_name: string;
  user_type: string;
}

interface StoreContextValue {
  settings: StoreSettings | null;
  cart: Cart | null;
  user: UserInfo | null;
  loadingAuth: boolean;
  sourceChannel: string;
  refreshCart: () => Promise<void>;
  addToCart: (variantId: number, quantity: number) => Promise<void>;
  updateCartItem: (itemId: number, quantity: number) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  refreshUser: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: { full_name: string; phone_number: string; email?: string; password: string }) => Promise<void>;
  logout: () => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [sourceChannel, setSourceChannel] = useState("direct");

  const refreshCart = useCallback(async () => {
    try {
      const data = await apiFetch<Cart>("/cart/");
      setCart(data);
    } catch {
      // ignore initial offline error
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoadingAuth(false);
      return;
    }
    try {
      const me = await apiFetch<UserInfo>("/auth/me/", { auth: true });
      setUser(me);
    } catch {
      clearAuthTokens();
      setUser(null);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("utm_source") || params.get("ref") || params.get("source");
      if (ref) {
        window.sessionStorage.setItem("nesanet_source_channel", ref);
        setSourceChannel(ref);
      } else {
        setSourceChannel(window.sessionStorage.getItem("nesanet_source_channel") || "direct");
      }
    }
    apiFetch<StoreSettings>("/store/settings/").then(setSettings).catch(() => null);
    refreshCart();
    refreshUser();
  }, [refreshCart, refreshUser]);

  const addToCart = async (variantId: number, quantity: number) => {
    const updated = await apiFetch<Cart>("/cart/items/", {
      method: "POST",
      body: JSON.stringify({ variant_id: variantId, quantity }),
    });
    setCart(updated);
  };

  const updateCartItem = async (itemId: number, quantity: number) => {
    const updated = await apiFetch<Cart>(`/cart/items/${itemId}/`, {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    });
    setCart(updated);
  };

  const removeCartItem = async (itemId: number) => {
    const updated = await apiFetch<Cart>(`/cart/items/${itemId}/`, {
      method: "DELETE",
    });
    setCart(updated);
  };

  const login = async (identifier: string, password: string) => {
    const data = await apiFetch<{ access: string; refresh: string; user: UserInfo }>("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ identifier, password, portal: "customer" }),
    });
    setAuthTokens(data.access, data.refresh);
    setUser(data.user);
    await refreshCart();
  };

  const register = async (payload: { full_name: string; phone_number: string; email?: string; password: string }) => {
    const data = await apiFetch<{ access: string; refresh: string; user: UserInfo }>("/auth/register/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setAuthTokens(data.access, data.refresh);
    setUser(data.user);
    await refreshCart();
  };

  const logout = () => {
    clearAuthTokens();
    setUser(null);
    refreshCart();
  };

  return (
    <StoreContext.Provider
      value={{
        settings,
        cart,
        user,
        loadingAuth,
        sourceChannel,
        refreshCart,
        addToCart,
        updateCartItem,
        removeCartItem,
        refreshUser,
        login,
        register,
        logout,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
