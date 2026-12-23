"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Truck } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";

export default function AdminDeliveryPage() {
  const [workers, setWorkers] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [vehicle, setVehicle] = useState("Motorbike");
  const [plate, setPlate] = useState("");
  const [area, setArea] = useState("");
  const [err, setErr] = useState("");

  const load = () => {
    apiFetch<any[]>("/admin/delivery-workers/").then(setWorkers).catch(() => {});
    apiFetch<{ results: any[] }>("/admin/deliveries/").then((d) => setDeliveries(d.results || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      await apiFetch("/admin/delivery-workers/", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          phone_number: phone,
          username: username || phone,
          password,
          vehicle_type: vehicle,
          vehicle_plate: plate,
          assigned_area: area,
          is_active: true,
        }),
      });
      setShowAdd(false);
      setFullName("");
      setPhone("");
      setUsername("");
      setPassword("");
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const toggleActive = async (w: any) => {
    await apiFetch(`/admin/delivery-workers/${w.id}/`, {
      method: "PATCH",
      body: JSON.stringify({ is_active: !w.is_active }),
    });
    load();
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8d7b67] font-semibold">Logistics</p>
            <h1 className="text-2xl font-bold">Delivery Fleet & Tracking</h1>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#231e19] px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Add Delivery Worker
          </button>
        </div>

        {showAdd && (
          <form onSubmit={handleCreateWorker} className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <h2 className="text-sm font-bold">New Delivery Personnel Account</h2>
            {err && <div className="text-xs text-red-700">{err}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="rounded-xl border px-3 py-2 text-xs" />
              <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+2519...)" className="rounded-xl border px-3 py-2 text-xs" />
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username (optional)" className="rounded-xl border px-3 py-2 text-xs" />
              <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="rounded-xl border px-3 py-2 text-xs" />
              <input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="Vehicle Type" className="rounded-xl border px-3 py-2 text-xs" />
              <input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="Plate Number" className="rounded-xl border px-3 py-2 text-xs" />
              <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Assigned Area (e.g. Bole)" className="sm:col-span-2 rounded-xl border px-3 py-2 text-xs" />
              <button type="submit" className="rounded-xl bg-[#231e19] text-white text-xs font-semibold py-2">Create Worker</button>
            </div>
          </form>
        )}

        {/* Fleet Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {workers.map((w) => (
            <div key={w.id} className="rounded-2xl border border-[#dfd3c5] bg-white p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-[#faf5ef] border flex items-center justify-center">
                    <Truck className="h-4 w-4 text-[#8d7b67]" />
                  </div>
                  <div>
                    <p className="font-bold text-sm">{w.user.full_name}</p>
                    <p className="text-xs text-[#706256]">{w.phone_number}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleActive(w)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    w.is_active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                  }`}
                >
                  {w.is_active ? "Active" : "Inactive"}
                </button>
              </div>
              <div className="text-xs text-[#5d5952] space-y-1">
                <p>{w.vehicle_type} {w.vehicle_plate ? `(${w.vehicle_plate})` : ""}</p>
                <p>Area: {w.assigned_area || "General"}</p>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#f2efe8] text-center text-xs">
                <div><p className="font-bold">{w.total_deliveries}</p><p className="text-[10px] text-[#706256]">Total</p></div>
                <div><p className="font-bold text-emerald-700">{w.successful_deliveries}</p><p className="text-[10px] text-[#706256]">Success</p></div>
                <div><p className="font-bold text-red-700">{w.failed_deliveries}</p><p className="text-[10px] text-[#706256]">Failed</p></div>
              </div>
            </div>
          ))}
        </div>

        {/* All Deliveries Table */}
        <div className="rounded-2xl border border-[#dfd3c5] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#dfd3c5]">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#706256]">Recent Delivery Assignments</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#faf5ef] border-b text-[11px] uppercase text-[#706256]">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Courier</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2efe8]">
                {deliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-mono font-bold">{d.order_number}</td>
                    <td className="px-4 py-3">{d.delivery_worker_name}</td>
                    <td className="px-4 py-3">{d.customer_name} ({d.customer_phone})</td>
                    <td className="px-4 py-3">{d.sub_city}</td>
                    <td className="px-4 py-3 font-semibold">{formatETB(d.total_etb)}</td>
                    <td className="px-4 py-3 uppercase font-semibold">{d.status.replace(/_/g, " ")}</td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/orders/${d.order_id}`} className="text-[#8d7b67] font-semibold hover:underline">
                        Open Order
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
