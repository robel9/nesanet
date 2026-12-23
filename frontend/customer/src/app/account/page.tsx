"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, MapPin, Package, Plus, Trash2, User } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";
import type { Order } from "@/lib/types";
import { useStore } from "@/context/StoreContext";

export default function AccountPage() {
  const router = useRouter();
  const { user, loadingAuth, logout, refreshUser } = useStore();
  const [addresses, setAddresses] = useState<any[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrSubCity, setAddrSubCity] = useState("Bole");
  const [addrSpecific, setAddrSpecific] = useState("");
  const [addrInstructions, setAddrInstructions] = useState("");

  useEffect(() => {
    if (!loadingAuth && !user) {
      router.replace("/account/login");
    }
  }, [loadingAuth, user, router]);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || "");
      setEmail(user.email || "");
      apiFetch<any>("/addresses/", { auth: true })
        .then((d) => setAddresses(Array.isArray(d) ? d : d?.results || []))
        .catch(() => setAddresses([]));
      apiFetch<any>("/account/orders/", { auth: true })
        .then((d) => setOrders(Array.isArray(d) ? d : d?.results || []))
        .catch(() => setOrders([]));
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/auth/me/", {
      method: "PATCH",
      auth: true,
      body: JSON.stringify({ full_name: fullName, email }),
    });
    await refreshUser();
    setSavedMsg("Profile updated.");
    setTimeout(() => setSavedMsg(""), 2500);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await apiFetch("/addresses/", {
      method: "POST",
      auth: true,
      body: JSON.stringify({
        label: addrLabel,
        full_name: user?.full_name || fullName,
        phone_number: user?.phone_number || "",
        city: "Addis Ababa",
        sub_city: addrSubCity,
        specific_address: addrSpecific,
        location_instructions: addrInstructions,
        is_default: addresses.length === 0,
      }),
    });
    setAddresses([created, ...addresses]);
    setShowAddrForm(false);
    setAddrSpecific("");
    setAddrInstructions("");
  };

  const handleDeleteAddress = async (id: number) => {
    await apiFetch(`/addresses/${id}/`, { method: "DELETE", auth: true });
    setAddresses(addresses.filter((a) => a.id !== id));
  };

  if (loadingAuth || !user) {
    return <div className="p-16 text-center text-sm">Loading account...</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#dfd3c5]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#8d7b67] font-semibold">Customer Account</p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold mt-1">Hello, {user.full_name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/account/orders"
            className="rounded-full border border-[#1e1915] px-5 py-2 text-xs uppercase tracking-wider font-semibold"
          >
            All Orders ({orders.length})
          </Link>
          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/");
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1e1915] px-5 py-2 text-xs uppercase tracking-wider font-semibold text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Profile */}
        <div className="lg:col-span-5 space-y-6">
          <form onSubmit={handleSaveProfile} className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold flex items-center gap-2">
              <User className="h-4 w-4 text-[#8d7b67]" /> Profile Details
            </h2>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1">Full Name</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1">Phone Number</label>
              <input disabled value={user.phone_number || ""} className="w-full rounded-xl border border-[#dfd3c5] bg-[#f3efe8] px-3.5 py-2 text-sm text-[#706256]" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2 text-sm" />
            </div>
            <div className="flex items-center justify-between">
              <button type="submit" className="rounded-full bg-[#1e1915] px-5 py-2 text-xs uppercase tracking-wider font-semibold text-white">
                Save Profile
              </button>
              {savedMsg && <span className="text-xs text-emerald-700 font-medium">{savedMsg}</span>}
            </div>
          </form>

          {/* Address Book */}
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-xl font-semibold flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#8d7b67]" /> Address Book
              </h2>
              <button
                type="button"
                onClick={() => setShowAddrForm(!showAddrForm)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#8d7b67] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>

            {showAddrForm && (
              <form onSubmit={handleAddAddress} className="rounded-xl bg-[#faf5ef] border border-[#dfd3c5] p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input required value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} placeholder="Label (Home/Work)" className="rounded-lg border px-3 py-2 text-xs bg-white" />
                  <input required value={addrSubCity} onChange={(e) => setAddrSubCity(e.target.value)} placeholder="Sub-city (Bole)" className="rounded-lg border px-3 py-2 text-xs bg-white" />
                </div>
                <input required value={addrSpecific} onChange={(e) => setAddrSpecific(e.target.value)} placeholder="Specific address" className="w-full rounded-lg border px-3 py-2 text-xs bg-white" />
                <input value={addrInstructions} onChange={(e) => setAddrInstructions(e.target.value)} placeholder="Landmark / instructions" className="w-full rounded-lg border px-3 py-2 text-xs bg-white" />
                <button type="submit" className="rounded-full bg-[#1e1915] px-4 py-1.5 text-xs font-semibold text-white">
                  Save Address
                </button>
              </form>
            )}

            <div className="space-y-3">
              {addresses.length === 0 ? (
                <p className="text-xs text-[#706256]">No saved addresses yet.</p>
              ) : (
                addresses.map((a) => (
                  <div key={a.id} className="rounded-xl border border-[#f0ebe2] p-3.5 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#1e1915]">
                        {a.label} {a.is_default && <span className="ml-1 text-[10px] text-[#8d7b67]">(Default)</span>}
                      </p>
                      <p className="text-[#4a4640] mt-0.5">{a.specific_address}, {a.sub_city}, {a.city}</p>
                      {a.location_instructions && <p className="text-[#8e887e] mt-0.5">{a.location_instructions}</p>}
                    </div>
                    <button type="button" onClick={() => handleDeleteAddress(a.id)} className="text-[#8e887e] hover:text-red-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Recent Orders */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-xl font-semibold flex items-center gap-2">
                <Package className="h-4 w-4 text-[#8d7b67]" /> Recent Orders
              </h2>
              <Link href="/account/orders" className="text-xs font-semibold underline">
                View All
              </Link>
            </div>

            {orders.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-[#706256]">You haven&apos;t placed any orders yet.</p>
                <Link href="/shop" className="inline-block rounded-full bg-[#1e1915] px-5 py-2 text-xs uppercase tracking-wider text-white">
                  Start Shopping
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.slice(0, 5).map((order) => (
                  <Link
                    key={order.id}
                    href={`/account/orders/${order.id}`}
                    className="block rounded-xl border border-[#dfd3c5] p-4 hover:border-[#1e1915] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-mono text-sm font-semibold">{order.order_number}</p>
                        <p className="text-xs text-[#706256] mt-0.5">{order.items_summary}</p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block rounded-full bg-[#faf5ef] border border-[#dfd3c5] px-3 py-1 text-[11px] font-semibold">
                          {order.status_display}
                        </span>
                        <p className="text-sm font-semibold mt-1">{formatETB(order.total_etb)}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
