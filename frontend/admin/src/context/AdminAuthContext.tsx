"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, clearAuthTokens, getAccessToken, setAuthTokens } from "@/lib/api";

export interface AdminUser {
  id: number;
  username: string;
  phone_number: string | null;
  email: string | null;
  full_name: string;
  user_type: string;
  is_superuser: boolean;
  role: { id: number; name: string; slug: string } | null;
  permissions: string[];
}

interface AdminAuthContextValue {
  user: AdminUser | null;
  loading: boolean;
  unreadCount: number;
  toast: { title: string; message: string } | null;
  dismissToast: () => void;
  hasPerm: (codename: string) => boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
  refreshNotifications: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);

  const refreshNotifications = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const data = await apiFetch<{ unread_count: number }>("/notifications/?unread=true");
      setUnreadCount(data.unread_count || 0);
    } catch {}
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<AdminUser>("/auth/me/");
      if (me.user_type !== "staff" && !me.is_superuser) {
        clearAuthTokens();
        setUser(null);
      } else {
        setUser(me);
        await refreshNotifications();
      }
    } catch {
      clearAuthTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Real-time WebSocket for new orders and status updates
  useEffect(() => {
    const token = getAccessToken();
    if (!user || !token) return;
    const wsBase = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8200/ws";
    const ws = new WebSocket(`${wsBase}/notifications/?token=${encodeURIComponent(token)}`);
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.event === "notification" && msg.notification) {
          setUnreadCount((c) => c + 1);
          setToast({ title: msg.notification.title, message: msg.notification.message });
        }
      } catch {}
    };
    return () => ws.close();
  }, [user]);

  const hasPerm = (codename: string) => {
    if (!user) return false;
    if (user.is_superuser || user.role?.slug === "super_admin") return true;
    return user.permissions.includes(codename);
  };

  const login = async (identifier: string, password: string) => {
    const data = await apiFetch<{ access: string; refresh: string; user: AdminUser }>("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ identifier, password, portal: "staff" }),
    });
    setAuthTokens(data.access, data.refresh);
    setUser(data.user);
    await refreshNotifications();
  };

  const logout = () => {
    clearAuthTokens();
    setUser(null);
  };

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        loading,
        unreadCount,
        toast,
        dismissToast: () => setToast(null),
        hasPerm,
        login,
        logout,
        refreshNotifications,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be inside AdminAuthProvider");
  return ctx;
}
