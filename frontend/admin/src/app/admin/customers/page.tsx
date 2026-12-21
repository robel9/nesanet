"use client";

import React, { useEffect, useState } from "react";
import { Ban, CheckCircle2, Search } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [noteText, setNoteText] = useState("");

  const load = () => {
    const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
    apiFetch<{ results: any[] }>(`/admin/customers/${qs}`)
      .then((d) => setCustomers(d.results || []))
      .catch(() => setCustomers([]));
  };

  useEffect(() => {
    load();
  }, [search]);

  const openCustomer = async (cust: any) => {
    setSelected(cust);
    const ord = await apiFetch<any[]>(`/admin/customers/${cust.id}/orders/`).catch(() => []);
    setOrders(ord);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteText.trim()) return;
    await apiFetch(`/admin/customers/${selected.id}/notes/`, {
      method: "POST",
      body: JSON.stringify({ note: noteText }),
    });
    setNoteText("");
    const updated = await apiFetch(`/admin/customers/${selected.id}/`);
    setSelected(updated);
    load();
  };

  const handleToggleBlock = async (cust: any) => {
    const updated = await apiFetch(`/admin/customers/${cust.id}/toggle-block/`, {
      method: "POST",
      body: JSON.stringify({ reason: "Flagged by store admin" }),
    });
    setSelected(updated);
    load();
  };

  return (
    <AdminShell>
      <div className="space-y-5">
        <h1 className="text-2xl font-bold">Customer Management</h1>

        <div className="rounded-2xl border border-[#e5e1d8] bg-white p-4">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#68645c]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, or email..."
              className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] pl-10 pr-4 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-[#e5e1d8] bg-white divide-y divide-[#f2efe8]">
            {customers.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openCustomer(c)}
                className={`w-full text-left p-4 flex items-center justify-between hover:bg-[#faf8f4] ${
                  selected?.id === c.id ? "bg-[#faf8f4]" : ""
                }`}
              >
                <div>
                  <p className="font-semibold text-sm">{c.full_name} {c.is_blocked && <span className="text-xs text-red-700">(Blocked)</span>}</p>
                  <p className="text-xs text-[#68645c]">{c.phone_number} · {c.default_city}</p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-semibold">{c.orders_count} orders</p>
                  <p className="text-[#68645c]">{formatETB(c.total_spent)}</p>
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-5">
            {selected ? (
              <div className="rounded-2xl border border-[#e5e1d8] bg-white p-5 space-y-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-lg font-bold">{selected.full_name}</h2>
                    <p className="text-xs text-[#68645c]">{selected.phone_number} · {selected.email || "No email"}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleBlock(selected)}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      selected.is_blocked ? "bg-emerald-700 text-white" : "bg-red-50 text-red-700 border border-red-200"
                    }`}
                  >
                    {selected.is_blocked ? <><CheckCircle2 className="h-3.5 w-3.5" /> Unblock</> : <><Ban className="h-3.5 w-3.5" /> Block</>}
                  </button>
                </div>

                <div className="space-y-2 border-t border-[#f0ebe2] pt-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#68645c]">Internal Notes</h3>
                  {selected.notes?.map((n: any) => (
                    <div key={n.id} className="rounded-lg bg-[#faf8f4] p-2.5 text-xs">
                      <p>{n.note}</p>
                      <p className="text-[10px] text-[#8a857c] mt-1">{n.author_name} · {new Date(n.created_at).toLocaleString()}</p>
                    </div>
                  ))}
                  <form onSubmit={handleAddNote} className="flex gap-2">
                    <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal customer note..." className="flex-1 rounded-lg border px-3 py-1.5 text-xs" />
                    <button type="submit" className="rounded-lg bg-[#161514] px-3 py-1.5 text-xs font-semibold text-white">Add</button>
                  </form>
                </div>

                <div className="space-y-2 border-t border-[#f0ebe2] pt-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#68645c]">Order History ({orders.length})</h3>
                  {orders.map((o) => (
                    <div key={o.id} className="flex justify-between text-xs border-b border-[#f5f2ec] pb-2">
                      <span className="font-mono font-semibold">{o.order_number}</span>
                      <span>{o.status_display} · {formatETB(o.total_etb)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#e5e1d8] bg-white p-10 text-center text-xs text-[#68645c]">
                Select a customer to view profile, notes, and order history.
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
