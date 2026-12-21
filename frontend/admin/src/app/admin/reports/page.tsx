"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch, getAccessToken, getApiUrl } from "@/lib/api";
import { formatETB } from "@/lib/utils";

export default function AdminReportsPage() {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [report, setReport] = useState<any>(null);

  const load = useCallback(() => {
    const qs = new URLSearchParams({ period });
    if (dateFrom) qs.set("date_from", dateFrom);
    if (dateTo) qs.set("date_to", dateTo);
    apiFetch(`/admin/reports/?${qs.toString()}`).then(setReport).catch(() => {});
  }, [period, dateFrom, dateTo]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExportCsv = async () => {
    const qs = new URLSearchParams({ export: "csv" });
    if (dateFrom) qs.set("date_from", dateFrom);
    if (dateTo) qs.set("date_to", dateTo);
    const res = await fetch(`${getApiUrl()}/admin/reports/?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${getAccessToken()}` },
    });
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nesanet-orders-report.csv";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Business Intelligence</p>
            <h1 className="text-2xl font-bold">Sales, Product & Delivery Reports</h1>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl bg-[#161514] px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>

        <div className="rounded-2xl border border-[#e5e1d8] bg-white p-4 flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold uppercase text-[#68645c] mb-1">Grouping</label>
            <select value={period} onChange={(e) => setPeriod(e.target.value as any)} className="rounded-xl border px-3 py-2 text-xs">
              <option value="daily">Daily Sales</option>
              <option value="weekly">Weekly Sales</option>
              <option value="monthly">Monthly Sales</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-[#68645c] mb-1">From Date</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-xl border px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-[#68645c] mb-1">To Date</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-xl border px-3 py-2 text-xs" />
          </div>
        </div>

        {report && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border bg-white p-4">
                <p className="text-[11px] uppercase text-[#68645c] font-semibold">Total Revenue</p>
                <p className="text-2xl font-bold mt-1">{formatETB(report.summary.total_revenue_etb)}</p>
              </div>
              <div className="rounded-2xl border bg-white p-4">
                <p className="text-[11px] uppercase text-[#68645c] font-semibold">Valid Orders</p>
                <p className="text-2xl font-bold mt-1">{report.summary.valid_orders}</p>
              </div>
              <div className="rounded-2xl border bg-white p-4">
                <p className="text-[11px] uppercase text-[#68645c] font-semibold">Completed Deliveries</p>
                <p className="text-2xl font-bold mt-1">{report.delivery_stats.delivered} / {report.delivery_stats.total}</p>
              </div>
              <div className="rounded-2xl border bg-white p-4">
                <p className="text-[11px] uppercase text-[#68645c] font-semibold">Repeat Customers</p>
                <p className="text-2xl font-bold mt-1">{report.customer_stats.repeat_customers} / {report.customer_stats.total_customers}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border bg-white p-5 space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Sales Breakdown ({period})</h2>
                <div className="divide-y text-xs">
                  {report.sales_breakdown.map((row: any) => (
                    <div key={row.period} className="py-2.5 flex justify-between">
                      <span>{row.period.slice(0, 10)}</span>
                      <span className="font-semibold">{row.orders} orders · {formatETB(row.revenue)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border bg-white p-5 space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#68645c]">Product Performance</h2>
                <div className="divide-y text-xs">
                  {report.product_performance.map((p: any, i: number) => (
                    <div key={i} className="py-2.5 flex justify-between">
                      <span>{p.items__product_name}</span>
                      <span className="font-semibold">{p.units_sold} sold · {formatETB(p.revenue)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
