"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, PackageCheck, Search, Truck, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";
import type { Order } from "@/lib/types";

const TIMELINE_STEPS = [
  { key: "placed", label: "Order placed" },
  { key: "received", label: "Order received by store" },
  { key: "customer_contacted", label: "Customer contacted" },
  { key: "confirmed", label: "Order confirmed" },
  { key: "preparing", label: "Preparing package" },
  { key: "ready_for_delivery", label: "Ready for delivery" },
  { key: "assigned_to_delivery", label: "Assigned to delivery worker" },
  { key: "out_for_delivery", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" },
];

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get("order_number") || "");
  const [phone, setPhone] = useState(searchParams.get("phone") || "");
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelFeedback, setCancelFeedback] = useState("");

  const fetchOrder = useCallback(async (num: string, ph: string) => {
    if (!num.trim()) return;
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ order_number: num.trim() });
      if (ph.trim()) qs.set("phone", ph.trim());
      const data = await apiFetch<Order>(`/orders/track/?${qs.toString()}`);
      setOrder(data);
    } catch (err: any) {
      setOrder(null);
      setError(err.message || "Could not locate order.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialNum = searchParams.get("order_number");
    const initialPhone = searchParams.get("phone") || "";
    if (initialNum) {
      fetchOrder(initialNum, initialPhone);
    }
  }, [searchParams, fetchOrder]);

  // Live WebSocket updates for tracked order
  useEffect(() => {
    if (!order?.order_number) return;
    const wsBase = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8200/ws";
    const ws = new WebSocket(`${wsBase}/orders/${order.order_number}/`);
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.event === "order_status_updated") {
          fetchOrder(order.order_number, phone);
        }
      } catch {}
    };
    return () => ws.close();
  }, [order?.order_number, phone, fetchOrder]);

  const handleCancelRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    try {
      const res = await apiFetch<{ detail: string }>(`/orders/track/${order.order_number}/request-cancel/`, {
        method: "POST",
        body: JSON.stringify({ phone: phone || order.customer_phone, reason: cancelReason }),
      });
      setCancelFeedback(res.detail);
      setCancelOpen(false);
      fetchOrder(order.order_number, phone);
    } catch (err: any) {
      setCancelFeedback(err.message || "Unable to submit request.");
    }
  };

  const currentIdx = order ? TIMELINE_STEPS.findIndex((s) => s.key === order.status) : -1;
  const isTerminalIssue = order && ["cancelled", "rejected", "failed_delivery", "returned"].includes(order.status);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="text-center space-y-2">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#b87d4b] font-semibold">Live Tracking</p>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold">Track Your Order</h1>
        <p className="text-sm text-[#6e6a63]">Enter your order number and phone number to view real-time progress.</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchOrder(orderNumber, phone);
        }}
        className="rounded-2xl border border-[#e6e0d6] bg-white p-5 grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <input
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Order Number (e.g. NS-20261220-...)"
          className="sm:col-span-5 rounded-xl border border-[#d6cfc2] bg-[#faf8f4] px-4 py-2.5 text-sm"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone Number (+2519...)"
          className="sm:col-span-4 rounded-xl border border-[#d6cfc2] bg-[#faf8f4] px-4 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-3 inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-xs uppercase tracking-wider font-semibold text-white hover:bg-[#2d2b28]"
        >
          <Search className="h-4 w-4" /> {loading ? "Checking..." : "Track"}
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</div>
      )}

      {order && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#e6e0d6] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#f0ebe2] pb-4">
              <div>
                <p className="text-xs text-[#6e6a63]">Order Number</p>
                <p className="font-mono text-lg font-semibold text-[#141413]">{order.order_number}</p>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141413] px-3.5 py-1.5 text-xs font-semibold text-white">
                  {order.status === "delivered" ? <PackageCheck className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                  {order.status_display}
                </span>
                <p className="mt-1 text-[11px] text-[#6e6a63]">
                  Updated {new Date(order.updated_at).toLocaleString()}
                </p>
              </div>
            </div>

            {isTerminalIssue && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-950">
                <XCircle className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
                <div>
                  <p className="font-semibold">Status: {order.status_display}</p>
                  {order.rejection_reason && <p className="mt-0.5">Reason: {order.rejection_reason}</p>}
                </div>
              </div>
            )}

            {/* 9-Step Visual Timeline */}
            <div className="space-y-3 pt-2">
              {TIMELINE_STEPS.map((step, index) => {
                const completed = currentIdx >= index && !isTerminalIssue;
                const isCurrent = currentIdx === index && !isTerminalIssue;
                const historyEntry = order.status_history?.find((h) => h.to_status === step.key);
                return (
                  <div key={step.key} className="flex items-start gap-3.5">
                    <div
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                        completed
                          ? "border-[#141413] bg-[#141413] text-white"
                          : "border-[#d6cfc2] bg-[#faf8f4] text-[#8e887e]"
                      }`}
                    >
                      {completed ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
                    </div>
                    <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#f5f2ec] pb-2.5">
                      <div>
                        <p className={`text-sm ${isCurrent ? "font-bold text-[#141413]" : completed ? "font-medium text-[#141413]" : "text-[#8e887e]"}`}>
                          {step.label}
                        </p>
                        {historyEntry?.note && (
                          <p className="text-xs text-[#6e6a63] mt-0.5">{historyEntry.note}</p>
                        )}
                      </div>
                      {historyEntry && (
                        <span className="text-[11px] text-[#6e6a63]">
                          {new Date(historyEntry.created_at).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {order.delivery_assignment && (
              <div className="rounded-xl bg-[#faf8f4] border border-[#e6e0d6] p-4 flex items-center justify-between text-sm">
                <div className="flex items-center gap-3">
                  <Truck className="h-5 w-5 text-[#b87d4b]" />
                  <div>
                    <p className="font-semibold">Courier: {order.delivery_assignment.delivery_worker_name}</p>
                    <p className="text-xs text-[#6e6a63]">{order.delivery_assignment.delivery_worker_phone}</p>
                  </div>
                </div>
                <span className="text-xs uppercase tracking-wider font-semibold text-[#b87d4b]">
                  {order.delivery_assignment.status.replace(/_/g, " ")}
                </span>
              </div>
            )}

            {/* Cancellation Request */}
            {!["delivered", "cancelled", "rejected", "returned"].includes(order.status) && (
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                {order.cancellation_requested ? (
                  <p className="text-xs text-amber-800 inline-flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" /> Cancellation request submitted ({order.cancellation_reason}).
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCancelOpen(!cancelOpen)}
                    className="text-xs font-semibold text-red-700 hover:underline"
                  >
                    Request Order Cancellation
                  </button>
                )}
                {cancelFeedback && <span className="text-xs text-emerald-700">{cancelFeedback}</span>}
              </div>
            )}

            {cancelOpen && (
              <form onSubmit={handleCancelRequest} className="rounded-xl border border-red-200 bg-red-50/50 p-4 space-y-3">
                <textarea
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Why would you like to cancel this order?"
                  className="w-full rounded-lg border border-[#d6cfc2] bg-white p-2.5 text-sm"
                  rows={2}
                />
                <div className="flex gap-2">
                  <button type="submit" className="rounded-full bg-red-700 px-4 py-2 text-xs font-semibold text-white">
                    Submit Cancellation Request
                  </button>
                  <button type="button" onClick={() => setCancelOpen(false)} className="rounded-full border px-4 py-2 text-xs">
                    Close
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Items Summary */}
          <div className="rounded-2xl border border-[#e6e0d6] bg-white p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold">Items in Order</h2>
            <div className="space-y-3">
              {order.items?.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-sm border-b border-[#f5f2ec] pb-2.5">
                  <div>
                    <p className="font-medium">{item.product_name}</p>
                    <p className="text-xs text-[#6e6a63]">{item.size} · {item.color} · Qty {item.quantity}</p>
                  </div>
                  <p className="font-semibold">{formatETB(item.subtotal_etb)}</p>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-semibold pt-2">
              <span>Total Paid / Due</span>
              <span>{formatETB(order.total_etb)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading tracking...</div>}>
      <TrackOrderContent />
    </Suspense>
  );
}
