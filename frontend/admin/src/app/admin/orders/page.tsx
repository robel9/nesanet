"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminOrdersPage() {
  const { unreadCount } = useAdminAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (statusFilter) qs.set("status", statusFilter);
    if (paymentFilter) qs.set("payment_method", paymentFilter);
    apiFetch<{ results: any[] }>(`/admin/orders/?${qs.toString()}`)
      .then((d) => setOrders(d.results || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [search, statusFilter, paymentFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders, unreadCount]);

  return (
    <AdminShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8d7b67] font-semibold">Order Workflow</p>
            <h1 className="text-2xl font-bold">Orders Management</h1>
          </div>
        </div>

        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#706256]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, customer name, or phone..."
              className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] pl-10 pr-4 py-2 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="sm:col-span-3 rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="placed">Order placed</option>
            <option value="received">Order received</option>
            <option value="customer_contacted">Customer contacted</option>
            <option value="confirmed">Order confirmed</option>
            <option value="preparing">Preparing package</option>
            <option value="ready_for_delivery">Ready for delivery</option>
            <option value="assigned_to_delivery">Assigned to delivery</option>
            <option value="out_for_delivery">Out for delivery</option>
            <option value="delivered">Delivered</option>
            <option value="failed_delivery">Failed delivery</option>
            <option value="cancelled">Cancelled</option>
            <option value="rejected">Rejected</option>
          </select>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="sm:col-span-3 rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3 py-2 text-sm"
          >
            <option value="">All Payments</option>
            <option value="cod">Cash on Delivery</option>
            <option value="bank_transfer">Bank Transfer</option>
          </select>
        </div>

        <div className="rounded-2xl border border-[#dfd3c5] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#faf5ef] border-b border-[#dfd3c5] text-[11px] uppercase tracking-wider text-[#706256]">
                <tr>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Worker</th>
                  <th className="px-4 py-3">Delivery</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2efe8]">
                {loading ? (
                  <tr><td colSpan={11} className="px-4 py-10 text-center text-[#706256]">Loading orders...</td></tr>
                ) : orders.length === 0 ? (
                  <tr><td colSpan={11} className="px-4 py-10 text-center text-[#706256]">No orders found.</td></tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#faf5ef]">
                      <td className="px-4 py-3 font-mono font-bold">{o.order_number}</td>
                      <td className="px-4 py-3 font-medium">{o.customer_name}</td>
                      <td className="px-4 py-3">{o.customer_phone}</td>
                      <td className="px-4 py-3 max-w-[180px] truncate">{o.items_summary}</td>
                      <td className="px-4 py-3 font-semibold">{formatETB(o.total_etb)}</td>
                      <td className="px-4 py-3 uppercase">{o.payment_method.replace("_", " ")}</td>
                      <td className="px-4 py-3 text-[#706256]">{new Date(o.created_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-full bg-[#231e19] text-white px-2.5 py-0.5 text-[10px] font-semibold">
                          {o.status_display}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#706256]">{o.assigned_worker_name || "—"}</td>
                      <td className="px-4 py-3 text-[#706256]">{o.assigned_delivery_worker_name || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/orders/${o.id}`}
                          className="rounded-lg bg-[#231e19] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#8d7b67]"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
