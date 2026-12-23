"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";
import type { Order } from "@/lib/types";
import { useStore } from "@/context/StoreContext";

export default function CustomerOrdersPage() {
  const router = useRouter();
  const { user, loadingAuth } = useStore();
  const [bucket, setBucket] = useState<"" | "active" | "completed" | "cancelled">("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!loadingAuth && !user) router.replace("/account/login");
  }, [loadingAuth, user, router]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const qs = bucket ? `?bucket=${bucket}` : "";
    apiFetch<{ results: Order[] }>(`/account/orders/${qs}`, { auth: true })
      .then((d) => setOrders(d.results || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [user, bucket]);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link href="/account" className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#706256] hover:text-[#1e1915]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Account
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#dfd3c5]">
        <h1 className="font-serif-display text-3xl font-semibold">Order History</h1>
        <div className="flex flex-wrap gap-2">
          {[
            { key: "", label: "All" },
            { key: "active", label: "Active" },
            { key: "completed", label: "Completed" },
            { key: "cancelled", label: "Cancelled" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setBucket(tab.key as any)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                bucket === tab.key ? "bg-[#1e1915] text-white" : "border border-[#c8b7a7] bg-white text-[#1e1915]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#706256]">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-12 text-center text-sm text-[#706256]">
          No orders in this category.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/account/orders/${order.id}`}
              className="block rounded-2xl border border-[#dfd3c5] bg-white p-5 hover:border-[#1e1915] transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-sm font-semibold">{order.order_number}</p>
                  <p className="text-xs text-[#706256] mt-1">{order.items_summary}</p>
                  <p className="text-[11px] text-[#8e887e] mt-1">Placed {new Date(order.created_at).toLocaleString()}</p>
                </div>
                <div className="text-right space-y-1">
                  <span className="inline-block rounded-full bg-[#faf5ef] border border-[#dfd3c5] px-3 py-1 text-xs font-semibold">
                    {order.status_display}
                  </span>
                  <p className="text-sm font-semibold">{formatETB(order.total_etb)}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
