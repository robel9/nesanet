"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminNotificationsPage() {
  const { refreshNotifications } = useAdminAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [integrations, setIntegrations] = useState<any>(null);

  const load = () => {
    apiFetch<any>("/notifications/")
      .then((d) => {
        setNotifications(d.results || []);
        setIntegrations(d.channel_integrations || null);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: number) => {
    await apiFetch(`/notifications/${id}/read/`, { method: "POST" });
    load();
    refreshNotifications();
  };

  const markAll = async () => {
    await apiFetch("/notifications/read-all/", { method: "POST" });
    load();
    refreshNotifications();
  };

  return (
    <AdminShell>
      <div className="space-y-6 max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Real-Time Alerts</p>
            <h1 className="text-2xl font-bold">Notification Center</h1>
          </div>
          <button
            type="button"
            onClick={markAll}
            className="inline-flex items-center gap-2 rounded-xl border border-[#161514] px-4 py-2 text-xs font-semibold"
          >
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        </div>

        {integrations && (
          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-4 flex flex-wrap gap-4 text-xs">
            <span className="font-semibold text-[#68645c]">External Channels:</span>
            <span>In-App & WebSocket: <strong className="text-emerald-700">Active</strong></span>
            <span>SMS: <strong>{integrations.sms_configured ? "Configured" : "Not Configured (set SMS_PROVIDER & SMS_API_KEY)"}</strong></span>
            <span>Telegram: <strong>{integrations.telegram_configured ? "Configured" : "Not Configured (set TELEGRAM_BOT_TOKEN)"}</strong></span>
            <span>WhatsApp: <strong>{integrations.whatsapp_configured ? "Configured" : "Not Configured (set WHATSAPP_API_TOKEN)"}</strong></span>
          </div>
        )}

        <div className="rounded-2xl border border-[#e5e1d8] bg-white divide-y divide-[#f2efe8]">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#68645c]">No notifications yet.</div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-4 ${n.is_read ? "bg-white" : "bg-[#faf8f4]"}`}
              >
                <div className="flex items-start gap-3">
                  <Bell className={`h-4 w-4 mt-1 shrink-0 ${n.is_read ? "text-[#8a857c]" : "text-[#b87d4b]"}`} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{n.title}</span>
                      <span className="rounded-full bg-[#efece6] px-2 py-0.5 text-[10px] uppercase font-semibold">{n.category}</span>
                      {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#b87d4b]" />}
                    </div>
                    <p className="text-xs text-[#4a4640] mt-1">{n.message}</p>
                    <p className="text-[11px] text-[#8a857c] mt-1">{new Date(n.created_at).toLocaleString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {n.link_path && (
                    <Link href={n.link_path} className="rounded-lg bg-[#161514] px-3 py-1.5 text-[11px] font-semibold text-white">
                      Open
                    </Link>
                  )}
                  {!n.is_read && (
                    <button type="button" onClick={() => markRead(n.id)} className="text-xs font-semibold text-[#b87d4b] hover:underline">
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AdminShell>
  );
}
