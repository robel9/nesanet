"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Shield, Truck } from "lucide-react";
import { DeliveryShell } from "@/components/DeliveryShell";
import { apiFetch } from "@/lib/api";
import { useDeliveryAuth } from "@/context/DeliveryAuthContext";

export default function DeliveryProfilePage() {
  const router = useRouter();
  const { user, logout, refreshUser } = useDeliveryAuth();
  const dp = user?.delivery_profile;
  const [busy, setBusy] = useState(false);

  const toggleAvailability = async () => {
    setBusy(true);
    try {
      await apiFetch("/delivery/profile/", {
        method: "PATCH",
        body: JSON.stringify({ is_available: !dp?.is_available }),
      });
      await refreshUser();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DeliveryShell>
      <div className="space-y-5">
        <h1 className="text-2xl font-bold">Courier Profile</h1>

        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-[#1e1915] text-[#a5907d] flex items-center justify-center">
              <Truck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold">{user?.full_name}</h2>
              <p className="text-xs text-[#706256]">{dp?.phone_number} · {dp?.vehicle_type} ({dp?.vehicle_plate || "No plate"})</p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#f0ebe2] pt-4">
            <div>
              <p className="text-sm font-semibold">Availability Status</p>
              <p className="text-xs text-[#706256]">Zone: {dp?.assigned_area || "All Addis Areas"}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={toggleAvailability}
              className={`rounded-full px-4 py-2 text-xs font-bold ${
                dp?.is_available ? "bg-emerald-700 text-white" : "bg-neutral-200 text-neutral-800"
              }`}
            >
              {dp?.is_available ? "Available for Dispatch" : "Unavailable / Off Duty"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-4 text-center">
            <p className="text-2xl font-bold">{dp?.total_deliveries ?? 0}</p>
            <p className="text-[11px] text-[#706256] uppercase mt-1">Total</p>
          </div>
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-4 text-center">
            <p className="text-2xl font-bold text-emerald-700">{dp?.successful_deliveries ?? 0}</p>
            <p className="text-[11px] text-[#706256] uppercase mt-1">Completed</p>
          </div>
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-4 text-center">
            <p className="text-2xl font-bold text-red-700">{dp?.failed_deliveries ?? 0}</p>
            <p className="text-[11px] text-[#706256] uppercase mt-1">Failed</p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-4 flex items-center gap-3 text-xs text-[#706256]">
          <Shield className="h-4 w-4 text-[#8d7b67] shrink-0" />
          <span>Access restricted to your personal delivery assignments only.</span>
        </div>

        <button
          type="button"
          onClick={() => {
            logout();
            router.push("/delivery/login");
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1e1915] py-3.5 text-xs font-bold uppercase tracking-wider text-white"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>
    </DeliveryShell>
  );
}
