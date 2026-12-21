"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, clearAuthTokens, getAccessToken, setAuthTokens } from "@/lib/api";

interface DeliveryUser {
  id: number;
  username: string;
  phone_number: string | null;
  full_name: string;
  user_type: string;
  delivery_profile?: any;
}

interface DeliveryAuthContextValue {
  user: DeliveryUser | null;
  loading: boolean;
  liveAlert: string | null;
  dismissAlert: () => void;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const DeliveryAuthContext = createContext<DeliveryAuthContextValue | undefined>(undefined);

export function DeliveryAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<DeliveryUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveAlert, setLiveAlert] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<DeliveryUser>("/auth/me/");
      if (me.user_type !== "delivery") {
        clearAuthTokens();
        setUser(null);
      } else {
        setUser(me);
      }
    } catch {
      clearAuthTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Real-time WebSocket for new delivery assignments
  useEffect(() => {
    const token = getAccessToken();
    if (!user || !token) return;
    const wsBase = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8200/ws";
    const ws = new WebSocket(`${wsBase}/notifications/?token=${encodeURIComponent(token)}`);
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.event === "notification" && msg.notification) {
          setLiveAlert(`${msg.notification.title}: ${msg.notification.message}`);
        }
      } catch {}
    };
    return () => ws.close();
  }, [user]);

  const login = async (identifier: string, password: string) => {
    const data = await apiFetch<{ access: string; refresh: string; user: DeliveryUser }>("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ identifier, password, portal: "delivery" }),
    });
    setAuthTokens(data.access, data.refresh);
    await refreshUser();
  };

  const logout = () => {
    clearAuthTokens();
    setUser(null);
  };

  return (
    <DeliveryAuthContext.Provider
      value={{
        user,
        loading,
        liveAlert,
        dismissAlert: () => setLiveAlert(null),
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </DeliveryAuthContext.Provider>
  );
}

export function useDeliveryAuth() {
  const ctx = useContext(DeliveryAuthContext);
  if (!ctx) throw new Error("useDeliveryAuth must be inside DeliveryAuthProvider");
  return ctx;
}
