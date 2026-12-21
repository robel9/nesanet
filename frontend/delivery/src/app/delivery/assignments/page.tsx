"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Phone, Search } from "lucide-react";
import { DeliveryShell } from "@/components/DeliveryShell";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";

export default function DeliveryAssignmentsPage() {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("active");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (statusFilter) qs.set("status", statusFilter);
    if (search.trim()) qs.set("search", search.trim());
    apiFetch<{ results: any[] }>(`/delivery/assignments/?${qs.toString()}`)
      .then((d) => setAssignments(d.results || []))
      .catch(() => setAssignments([]))
      .finally(() => setLoading(false));
  }, [statusFilter, search]);

  return (
    <DeliveryShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Assigned Deliveries</h1>

        <div className="relative">
          <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#68645c]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, phone, or area..."
            className="w-full rounded-xl border border-[#d6cfc2] bg-white pl-10 pr-4 py-2.5 text-sm"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { key: "active", label: "Active" },
            { key: "", label: "All" },
            { key: "assigned", label: "Assigned" },
            { key: "out_for_delivery", label: "Out for Delivery" },
            { key: "delivered", label: "Delivered" },
            { key: "failed", label: "Failed" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold ${
                statusFilter === tab.key ? "bg-[#141413] text-white" : "bg-white border border-[#e5e1d8] text-[#141413]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-[#68645c]">Loading deliveries...</div>
        ) : assignments.length === 0 ? (
          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-10 text-center text-sm text-[#68645c]">
            No deliveries match this filter.
          </div>
        ) : (
          <div className="space-y-3">
            {assignments.map((a) => (
              <Link
                key={a.id}
                href={`/delivery/assignments/${a.id}`}
                className="block rounded-2xl border border-[#e5e1d8] bg-white p-4 space-y-2.5 hover:border-[#141413] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-[#b87d4b]">{a.order_number}</p>
                    <p className="text-base font-bold">{a.customer_name}</p>
                  </div>
                  <span className="rounded-full bg-[#f6f5f1] border border-[#e5e1d8] px-3 py-1 text-[11px] font-semibold uppercase">
                    {a.status.replace(/_/g, " ")}
                  </span>
                </div>

                <div className="text-xs text-[#5d5952] space-y-1">
                  <p className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-[#b87d4b]" /> {a.customer_phone}</p>
                  <p className="flex items-start gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#b87d4b] shrink-0 mt-0.5" />
                    <span>{a.sub_city}, {a.city} — {a.specific_address}</span>
                  </p>
                </div>

                <div className="pt-2 border-t border-[#f2efe8] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>{a.products_count} items · Fee {formatETB(a.delivery_fee_etb)}</span>
                  <span className="font-bold text-[#141413]">{formatETB(a.total_etb)} · {a.payment_method.toUpperCase()}</span>
                </div>
                <p className="text-[11px] text-[#8a857c]">Assigned: {new Date(a.assigned_at).toLocaleString()}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </DeliveryShell>
  );
}
