"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Phone, Truck, UserCheck, XCircle } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { hasPerm } = useAdminAuth();
  const [order, setOrder] = useState<any>(null);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [riders, setRiders] = useState<any[]>([]);
  const [selectedWorker, setSelectedWorker] = useState("");
  const [selectedRider, setSelectedRider] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  const loadOrder = useCallback(() => {
    apiFetch(`/admin/orders/${id}/`)
      .then((d) => {
        setOrder(d);
        setInternalNotes(d.internal_notes || "");
        setSelectedWorker(d.assigned_worker ? String(d.assigned_worker) : "");
        setSelectedRider(d.assigned_delivery_worker ? String(d.assigned_delivery_worker) : "");
      })
      .catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    loadOrder();
    if (hasPerm("staff.manage") || hasPerm("orders.assign_worker")) {
      apiFetch<any[]>("/admin/staff/").then(setStaffList).catch(() => {});
    }
    if (hasPerm("orders.assign_delivery") || hasPerm("delivery.manage")) {
      apiFetch<any[]>("/admin/delivery-workers/").then(setRiders).catch(() => {});
    }
  }, [loadOrder, hasPerm]);

  const runTransition = async (to_status: string, extra?: any) => {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const updated = await apiFetch(`/admin/orders/${id}/transition/`, {
        method: "POST",
        body: JSON.stringify({ to_status, ...extra }),
      });
      setOrder(updated);
      setShowReject(false);
      setFeedback(`Order status updated to ${updated.status_display}.`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAssignWorker = async () => {
    if (!selectedWorker) return;
    setBusy(true);
    setError("");
    try {
      const updated = await apiFetch(`/admin/orders/${id}/assign-worker/`, {
        method: "POST",
        body: JSON.stringify({ worker_id: Number(selectedWorker) }),
      });
      setOrder(updated);
      setFeedback("Store worker assigned.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAssignDelivery = async () => {
    if (!selectedRider) return;
    setBusy(true);
    setError("");
    try {
      const updated = await apiFetch(`/admin/orders/${id}/assign-delivery/`, {
        method: "POST",
        body: JSON.stringify({ delivery_worker_id: Number(selectedRider) }),
      });
      setOrder(updated);
      setFeedback("Delivery worker assigned and notified.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPayment = async () => {
    setBusy(true);
    try {
      const updated = await apiFetch(`/admin/orders/${id}/verify-payment/`, {
        method: "POST",
        body: JSON.stringify({ payment_status: "verified" }),
      });
      setOrder(updated);
      setFeedback("Payment verified.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNotes = async () => {
    setBusy(true);
    try {
      const updated = await apiFetch(`/admin/orders/${id}/`, {
        method: "PATCH",
        body: JSON.stringify({ internal_notes: internalNotes }),
      });
      setOrder(updated);
      setFeedback("Internal notes saved.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!order) return <AdminShell><div className="py-16 text-center text-sm">{error || "Loading order..."}</div></AdminShell>;

  const canAssignDelivery = ["confirmed", "preparing", "ready_for_delivery", "assigned_to_delivery", "failed_delivery"].includes(order.status);

  return (
    <AdminShell>
      <div className="space-y-6">
        <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#68645c]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Orders
        </Link>

        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">{error}</div>}
        {feedback && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">{feedback}</div>}

        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#e5e1d8] rounded-2xl p-6">
          <div>
            <p className="font-mono text-lg font-bold">{order.order_number}</p>
            <p className="text-xs text-[#68645c]">Placed {new Date(order.created_at).toLocaleString()} · Channel: {order.source_channel}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-[#161514] px-4 py-1.5 text-xs font-semibold text-white">
              {order.status_display}
            </span>
            <a
              href={`tel:${order.customer_phone}`}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white"
            >
              <Phone className="h-3.5 w-3.5" /> Call {order.customer_phone}
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            {/* Order Workflow Actions */}
            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Confirmation & Preparation Workflow</h2>

              <div className="flex flex-wrap gap-2">
                {order.status === "placed" && (
                  <button type="button" disabled={busy} onClick={() => runTransition("received")} className="rounded-xl border border-[#161514] px-4 py-2 text-xs font-semibold">
                    1. Mark Received
                  </button>
                )}
                {["placed", "received"].includes(order.status) && (
                  <button type="button" disabled={busy} onClick={() => runTransition("customer_contacted")} className="rounded-xl border border-[#161514] px-4 py-2 text-xs font-semibold">
                    2. Customer Contacted
                  </button>
                )}
                {["placed", "received", "customer_contacted"].includes(order.status) && (
                  <button type="button" disabled={busy} onClick={() => runTransition("confirmed")} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">
                    <CheckCircle2 className="h-3.5 w-3.5" /> 3. Confirm Order
                  </button>
                )}
                {order.status === "confirmed" && (
                  <button type="button" disabled={busy} onClick={() => runTransition("preparing")} className="rounded-xl bg-[#b87d4b] px-4 py-2 text-xs font-semibold text-white">
                    4. Preparing Package
                  </button>
                )}
                {["confirmed", "preparing"].includes(order.status) && (
                  <button type="button" disabled={busy} onClick={() => runTransition("ready_for_delivery")} className="rounded-xl bg-[#161514] px-4 py-2 text-xs font-semibold text-white">
                    5. Ready for Delivery
                  </button>
                )}
                {!["delivered", "cancelled", "rejected", "returned"].includes(order.status) && (
                  <button type="button" onClick={() => setShowReject(!showReject)} className="inline-flex items-center gap-1 rounded-xl border border-red-300 px-4 py-2 text-xs font-semibold text-red-700">
                    <XCircle className="h-3.5 w-3.5" /> Reject Order
                  </button>
                )}
              </div>

              {showReject && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 space-y-2">
                  <input
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason for rejecting order (required)"
                    className="w-full rounded-lg border bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy || !rejectReason.trim()}
                    onClick={() => runTransition("rejected", { reason: rejectReason })}
                    className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Confirm Rejection
                  </button>
                </div>
              )}
            </div>

            {/* Order Items */}
            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Order Items</h2>
              <div className="divide-y divide-[#f2efe8]">
                {order.items?.map((item: any) => (
                  <div key={item.id} className="py-3 flex justify-between text-sm">
                    <div>
                      <p className="font-semibold">{item.product_name}</p>
                      <p className="text-xs text-[#68645c]">SKU: {item.product_sku} · {item.size} · {item.color} · Qty {item.quantity}</p>
                    </div>
                    <p className="font-semibold">{formatETB(item.subtotal_etb)}</p>
                  </div>
                ))}
              </div>
              <div className="border-t border-[#e5e1d8] pt-3 space-y-1 text-sm">
                <div className="flex justify-between text-[#68645c]"><span>Subtotal</span><span>{formatETB(order.subtotal_etb)}</span></div>
                <div className="flex justify-between text-[#68645c]"><span>Delivery Fee</span><span>{formatETB(order.delivery_fee_etb)}</span></div>
                <div className="flex justify-between font-bold text-base pt-1"><span>Total</span><span>{formatETB(order.total_etb)}</span></div>
              </div>
            </div>

            {/* History */}
            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-6 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Order Audit Trail</h2>
              {order.status_history?.map((h: any) => (
                <div key={h.id} className="flex justify-between text-xs border-b border-[#f5f2ec] pb-2">
                  <div>
                    <span className="font-bold uppercase">{h.to_status.replace(/_/g, " ")}</span>
                    {h.note && <span className="text-[#68645c]"> — {h.note}</span>}
                    {h.changed_by_name && <span className="text-[#b87d4b]"> ({h.changed_by_name})</span>}
                  </div>
                  <span className="text-[#8a857c]">{new Date(h.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* Customer & Delivery Address */}
            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-6 space-y-3 text-sm">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Customer & Address</h2>
              <p className="font-bold">{order.customer_name}</p>
              <p className="text-xs text-[#68645c]">Phone: {order.customer_phone} {order.customer_alt_phone ? `/ ${order.customer_alt_phone}` : ""}</p>
              <p className="text-xs text-[#3a3834]">{order.specific_address}, {order.sub_city}, {order.city}</p>
              {order.location_instructions && <p className="text-xs bg-[#faf8f4] p-2.5 rounded-lg">Landmark: {order.location_instructions}</p>}
              {order.order_notes && <p className="text-xs bg-[#faf8f4] p-2.5 rounded-lg">Notes: {order.order_notes}</p>}

              <div className="pt-3 border-t border-[#f0ebe2] flex items-center justify-between">
                <div className="text-xs">
                  <p className="font-semibold uppercase">{order.payment_method.replace("_", " ")}</p>
                  <p className="text-[#68645c]">Status: {order.payment_status.replace("_", " ")}</p>
                </div>
                {order.payment_status !== "verified" && (
                  <button type="button" onClick={handleVerifyPayment} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white">
                    Verify Payment
                  </button>
                )}
              </div>
            </div>

            {/* Assign Store Worker */}
            {staffList.length > 0 && (
              <div className="rounded-2xl border border-[#e5e1d8] bg-white p-6 space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c] flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-[#b87d4b]" /> Assign Store Worker
                </h2>
                <div className="flex gap-2">
                  <select value={selectedWorker} onChange={(e) => setSelectedWorker(e.target.value)} className="flex-1 rounded-xl border border-[#d6cfc2] px-3 py-2 text-xs">
                    <option value="">Select worker...</option>
                    {staffList.map((s) => (
                      <option key={s.id} value={s.user.id}>{s.user.full_name} ({s.role_detail.name})</option>
                    ))}
                  </select>
                  <button type="button" onClick={handleAssignWorker} className="rounded-xl bg-[#161514] px-4 py-2 text-xs font-semibold text-white">
                    Assign
                  </button>
                </div>
              </div>
            )}

            {/* Assign Delivery Worker */}
            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-6 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c] flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-[#b87d4b]" /> Assign Delivery Worker
              </h2>
              {!canAssignDelivery ? (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  Order must be <strong>Confirmed</strong> before assigning a delivery worker.
                </p>
              ) : (
                <div className="flex gap-2">
                  <select value={selectedRider} onChange={(e) => setSelectedRider(e.target.value)} className="flex-1 rounded-xl border border-[#d6cfc2] px-3 py-2 text-xs">
                    <option value="">Select delivery worker...</option>
                    {riders.filter((r) => r.is_active).map((r) => (
                      <option key={r.id} value={r.user.id}>{r.user.full_name} ({r.assigned_area || r.vehicle_type})</option>
                    ))}
                  </select>
                  <button type="button" onClick={handleAssignDelivery} className="rounded-xl bg-[#161514] px-4 py-2 text-xs font-semibold text-white">
                    Dispatch
                  </button>
                </div>
              )}
            </div>

            {/* Internal Notes */}
            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-6 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Internal Staff Notes</h2>
              <textarea
                rows={3}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] p-3 text-xs"
                placeholder="Private notes for store workers and managers..."
              />
              <button type="button" onClick={handleSaveNotes} className="rounded-xl border border-[#161514] px-4 py-2 text-xs font-semibold">
                Save Notes
              </button>
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
