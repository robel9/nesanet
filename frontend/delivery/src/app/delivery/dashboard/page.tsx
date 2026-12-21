"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, MapPin, Phone, Truck, XCircle } from "lucide-react";
import { DeliveryShell } from "@/components/DeliveryShell";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";
import { useDeliveryAuth } from "@/context/DeliveryAuthContext";

export default function DeliveryDashboardPage() {
  const { liveAlert } = useDeliveryAuth();
  const [stats, setStats] = useState<any>(null);
  const [activeAssignments, setActiveAssignments] = useState<any[]>([]);

  const loadData = () => {
    apiFetch("/delivery/dashboard/").then(setStats).catch(() => {});
    apiFetch<{ results: any[] }>("/delivery/assignments/?status=active")
      .then((d) => setActiveAssignments(d.results || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
  }, [liveAlert]);

  const cards = [
    { label: "Total Assigned", value: stats?.total_assigned ?? 0, icon: Truck, color: "bg-white" },
    { label: "Pending", value: stats?.pending_deliveries ?? 0, icon: Clock, color: "bg-amber-50 border-amber-200" },
    { label: "Today's", value: stats?.todays_deliveries ?? 0, icon: MapPin, color: "bg-white" },
    { label: "Completed", value: stats?.completed_deliveries ?? 0, icon: CheckCircle2, color: "bg-emerald-50 border-emerald-200" },
    { label: "Failed", value: stats?.failed_deliveries ?? 0, icon: XCircle, color: "bg-red-50 border-red-200" },
  ];

  return (
    <DeliveryShell>
      <div className="space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[#b87d4b] font-semibold">Courier Dashboard</p>
          <h1 className="text-2xl font-bold mt-0.5">Your Assigned Route</h1>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className={`rounded-2xl border border-[#e5e1d8] p-4 ${c.color}`}>
                <div className="flex items-center justify-between text-[#68645c]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider">{c.label}</span>
                  <Icon className="h-4 w-4" />
                </div>
                <p className="mt-2 text-2xl font-bold">{c.value}</p>
              </div>
            );
          })}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Active Deliveries ({activeAssignments.length})</h2>
            <Link href="/delivery/assignments" className="text-xs font-semibold text-[#b87d4b] inline-flex items-center gap-1">
              All Assignments <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {activeAssignments.length === 0 ? (
            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-8 text-center text-sm text-[#68645c]">
              No pending deliveries assigned to you right now.
            </div>
          ) : (
            <div className="space-y-3">
              {activeAssignments.map((a) => (
                <div key={a.id} className="rounded-2xl border border-[#e5e1d8] bg-white p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#b87d4b]">{a.order_number}</span>
                      <h3 className="text-base font-bold mt-0.5">{a.customer_name}</h3>
                      <p className="text-xs text-[#68645c]">{a.sub_city} · {a.specific_address}</p>
                    </div>
                    <span className="rounded-full bg-[#141413] px-3 py-1 text-[11px] font-semibold text-white uppercase">
                      {a.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5d5952] pt-2 border-t border-[#f2efe8]">
                    <span>{a.products_count} items · <strong className="text-[#141413]">{formatETB(a.total_etb)}</strong> ({a.payment_method.toUpperCase()})</span>
                    <span>Fee: {formatETB(a.delivery_fee_etb)}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <a
                      href={`tel:${a.customer_phone}`}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cfc2] py-2.5 text-xs font-semibold text-[#141413]"
                    >
                      <Phone className="h-3.5 w-3.5" /> Call Customer
                    </a>
                    <Link
                      href={`/delivery/assignments/${a.id}`}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] py-2.5 text-xs font-semibold text-white"
                    >
                      Open Delivery
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DeliveryShell>
  );
}
