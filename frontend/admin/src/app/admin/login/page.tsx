"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminLoginPage() {
  const router = useRouter();
  const { login } = useAdminAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(identifier, password);
      router.push("/admin/dashboard");
    } catch (err: any) {
      setError(err.message || "Invalid staff credentials.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-b from-[#f0dec8]/45 via-[#faf5ef] to-[#faf5ef]">
      <div className="w-full max-w-md rounded-2xl border border-[#dfd3c5] bg-white p-8 space-y-6 shadow-sm">
        <div className="flex flex-col items-center text-center space-y-3">
          <img src="/nitsu-logo.png" alt="NITSU Shapewear" className="h-20 w-auto object-contain" />
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-[#8d7b67] font-semibold">Store Management</p>
            <h1 className="text-2xl font-bold text-[#1e1915] mt-0.5">Admin &amp; Staff Sign In</h1>
          </div>
        </div>

        {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Username, Phone, or Email</label>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="nesanet_admin"
              className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-3 text-sm focus:outline-none focus:border-[#8d7b67]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-3 text-sm focus:outline-none focus:border-[#8d7b67]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#8d7b67] py-3.5 text-sm font-semibold text-[#faf5ef] hover:bg-[#1e1915] transition-colors"
          >
            {busy ? "Signing In..." : "Sign In to Admin"}
          </button>
        </form>

        <div className="border-t border-[#f0dec8] pt-3 text-[11px] text-[#706256] space-y-1">
          <p className="font-semibold text-[#1e1915]">Dev Staff Accounts:</p>
          <p>Super Admin: nesanet_admin / Nesanet123!</p>
          <p>Store Manager: store_manager / Staff123!</p>
          <p>Order Manager: order_manager / Staff123!</p>
          <p>Store Worker: store_worker / Staff123!</p>
          <p>Delivery Manager: delivery_manager / Staff123!</p>
        </div>
      </div>
    </div>
  );
}
