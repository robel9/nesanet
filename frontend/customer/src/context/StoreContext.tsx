"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, clearAuthTokens, getAccessToken, setAuthTokens } from "@/lib/api";
import { FALLBACK_PRODUCTS, FALLBACK_SETTINGS } from "@/lib/fallbackCatalog";
import type { Cart, CartItem, StoreSettings } from "@/lib/types";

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
    apiFetch<StoreSettings>("/store/settings/")
      .then(setSettings)
      .catch(() => setSettings(FALLBACK_SETTINGS));
    refreshCart();
    refreshUser();
  }, [refreshCart, refreshUser]);

  const recomputeFallbackCart = (items: CartItem[]): Cart => {
    const subtotal = items.reduce((sum, i) => sum + Number(i.unit_price_etb) * i.quantity, 0);
    const total_items = items.reduce((sum, i) => sum + i.quantity, 0);
    return {
      id: 1,
      session_key: "preview",
      items,
      subtotal_etb: subtotal.toFixed(2),
      total_items,
    };
  };

  const addToCart = async (variantId: number, quantity: number) => {
    try {
      const updated = await apiFetch<Cart>("/cart/items/", {
        method: "POST",
        body: JSON.stringify({ variant_id: variantId, quantity }),
      });
      setCart(updated);
    } catch (err) {
      if (err instanceof TypeError) {
        const prod = FALLBACK_PRODUCTS.find((p) => p.variants?.some((v) => v.id === variantId));
        const variant = prod?.variants?.find((v) => v.id === variantId);
        if (!prod || !variant) throw err;
        const currentItems = [...(cart?.items || [])];
        const existingIdx = currentItems.findIndex((i) => i.variant === variantId);
        if (existingIdx >= 0) {
          const newQty = currentItems[existingIdx].quantity + quantity;
          currentItems[existingIdx] = {
            ...currentItems[existingIdx],
            quantity: newQty,
            subtotal_etb: (Number(variant.unit_price_etb) * newQty).toFixed(2),
          };
        } else {
          currentItems.push({
            id: Date.now(),
            product_id: prod.id,
            product_name: prod.name,
            product_slug: prod.slug,
            variant: variant.id,
            size: variant.size,
            color: variant.color,
            color_hex: variant.color_hex,
            variant_sku: variant.variant_sku,
            quantity,
            unit_price_etb: variant.unit_price_etb,
            subtotal_etb: (Number(variant.unit_price_etb) * quantity).toFixed(2),
            available_quantity: variant.available_quantity,
            image_url: prod.primary_image || "",
          });
        }
        setCart(recomputeFallbackCart(currentItems));
        return;
      }
      throw err;
    }
  };

  const updateCartItem = async (itemId: number, quantity: number) => {
    try {
      const updated = await apiFetch<Cart>(`/cart/items/${itemId}/`, {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      });
      setCart(updated);
    } catch (err) {
      if (err instanceof TypeError && cart) {
        const items =
          quantity <= 0
            ? cart.items.filter((i) => i.id !== itemId)
            : cart.items.map((i) =>
                i.id === itemId
                  ? { ...i, quantity, subtotal_etb: (Number(i.unit_price_etb) * quantity).toFixed(2) }
                  : i
              );
        setCart(recomputeFallbackCart(items));
        return;
      }
      throw err;
    }
  };

  const removeCartItem = async (itemId: number) => {
    try {
      const updated = await apiFetch<Cart>(`/cart/items/${itemId}/`, {
        method: "DELETE",
      });
      setCart(updated);
    } catch (err) {
      if (err instanceof TypeError && cart) {
        setCart(recomputeFallbackCart(cart.items.filter((i) => i.id !== itemId)));
        return;
      }
      throw err;
    }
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
