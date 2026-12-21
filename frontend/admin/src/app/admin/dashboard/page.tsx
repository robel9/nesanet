"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, DollarSign, Package, ShoppingBag, Truck, Users } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminDashboardPage() {
  const { unreadCount } = useAdminAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/admin/dashboard/")
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [unreadCount]);

  if (loading) return <AdminShell><div className="py-16 text-center text-sm">Loading dashboard metrics...</div></AdminShell>;

  const s = data?.stats || {};
  const chartData: { date: string; revenue: number; orders: number }[] = data?.chart_data || [];
  const maxRev = Math.max(1, ...chartData.map((d) => d.revenue));
  const maxOrders = Math.max(1, ...chartData.map((d) => d.orders));

  const kpis = [
    { label: "Total Revenue", value: formatETB(s.total_revenue_etb || 0), icon: DollarSign },
    { label: "Total Orders", value: s.total_orders ?? 0, icon: ShoppingBag },
    { label: "Pending Orders", value: s.pending_orders ?? 0, icon: Clock },
    { label: "Confirmed Orders", value: s.confirmed_orders ?? 0, icon: CheckCircle2 },
    { label: "Awaiting Prep", value: s.awaiting_preparation ?? 0, icon: Package },
    { label: "Out for Delivery", value: s.out_for_delivery ?? 0, icon: Truck },
    { label: "Completed Deliveries", value: s.completed_deliveries ?? 0, icon: CheckCircle2 },
    { label: "Cancelled / Rejected", value: s.cancelled_orders ?? 0, icon: AlertTriangle },
    { label: "Total Customers", value: s.total_customers ?? 0, icon: Users },
    { label: "Active Products", value: s.total_products ?? 0, icon: Package },
    { label: "Low-Stock Variants", value: s.low_stock_count ?? 0, icon: AlertTriangle },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Live Database Analytics</p>
            <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">Store Overview</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/admin/orders" className="rounded-xl border border-[#d6cfc2] bg-white px-4 py-2 text-xs font-semibold">
              Manage Orders
            </Link>
            <Link href="/admin/products/create" className="rounded-xl bg-[#161514] px-4 py-2 text-xs font-semibold text-white">
              + Add Product
            </Link>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="rounded-2xl border border-[#e5e1d8] bg-white p-4">
                <div className="flex items-center justify-between text-[#68645c]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider">{k.label}</span>
                  <Icon className="h-4 w-4 text-[#b87d4b]" />
                </div>
                <p className="mt-2 text-xl sm:text-2xl font-bold">{k.value}</p>
              </div>
            );
          })}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Revenue (Last 14 Days · ETB)</h2>
            {chartData.length === 0 ? (
              <p className="text-xs text-[#8a857c] py-8 text-center">No revenue data in this window.</p>
            ) : (
              <div className="flex items-end gap-2 h-40 pt-4">
                {chartData.map((d) => (
                  <div key={d.date} className="flex-1 flex flex-col items-center gap-1 group">
                    <span className="text-[10px] text-[#68645c] opacity-0 group-hover:opacity-100">{Math.round(d.revenue)}</span>
                    <div
                      className="w-full rounded-t-md bg-[#161514] hover:bg-[#b87d4b] transition-colors"
                      style={{ height: `${Math.max(8, (d.revenue / maxRev) * 110)}px` }}
                      title={`${d.date}: ${formatETB(d.revenue)}`}
                    />
                    <span className="text-[10px] text-[#8a857c]">{d.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Orders Volume (Last 14 Days)</h2>
            {chartData.length === 0 ? (
              <p className="text-xs text-[#8a857c] py-8 text-center">No order data in this window.</p>
            ) : (
              <div className="flex items-end gap-2 h-40 pt-4">
                {chartData.map((d) => (
                  <div key={d.date} className="flex-1 flex flex-col items-center gap-1 group">
                    <span className="text-[10px] font-semibold">{d.orders}</span>
                    <div
                      className="w-full rounded-t-md bg-[#c88d55]"
                      style={{ height: `${Math.max(8, (d.orders / maxOrders) * 110)}px` }}
                      title={`${d.date}: ${d.orders} orders`}
                    />
                    <span className="text-[10px] text-[#8a857c]">{d.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Orders & Low Stock */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-[#e5e1d8] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Recent Orders</h2>
              <Link href="/admin/orders" className="text-xs font-semibold text-[#b87d4b] hover:underline">View All</Link>
            </div>
            <div className="divide-y divide-[#f2efe8]">
              {(data?.recent_orders || []).map((o: any) => (
                <Link key={o.id} href={`/admin/orders/${o.id}`} className="py-3 flex items-center justify-between gap-3 hover:bg-[#faf8f4] px-2 rounded-lg">
                  <div>
                    <p className="font-mono text-xs font-bold">{o.order_number}</p>
                    <p className="text-xs text-[#68645c]">{o.customer_name} · {o.customer_phone}</p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-full bg-[#f6f5f2] px-2.5 py-0.5 text-[11px] font-semibold">
                      {o.status_display}
                    </span>
                    <p className="text-xs font-bold mt-1">{formatETB(o.total_etb)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Best-Selling Products</h2>
              {(data?.best_sellers || []).length === 0 ? (
                <p className="text-xs text-[#8a857c]">No sales recorded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.best_sellers.map((b: any, i: number) => (
                    <div key={i} className="flex items-center justify-between text-xs border-b border-[#f5f2ec] pb-2">
                      <span className="font-medium truncate">{b.items__product_name}</span>
                      <span className="font-bold shrink-0">{b.units_sold} sold · {formatETB(b.revenue)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Low-Stock Alerts</h2>
              {(data?.low_stock_items || []).length === 0 ? (
                <p className="text-xs text-emerald-700">All product variants are well stocked.</p>
              ) : (
                <div className="space-y-2">
                  {data.low_stock_items.map((item: any) => (
                    <Link
                      key={item.variant_id}
                      href={`/admin/products/${item.product_id}/edit`}
                      className="flex items-center justify-between text-xs rounded-lg bg-amber-50 border border-amber-200 px-3 py-2"
                    >
                      <span>{item.product_name} ({item.size}/{item.color})</span>
                      <span className="font-bold text-amber-900">{item.available_quantity} left</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
