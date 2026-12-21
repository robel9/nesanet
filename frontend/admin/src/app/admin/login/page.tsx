"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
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
    <div className="min-h-screen flex items-center justify-center px-4 bg-[#f6f5f2]">
      <div className="w-full max-w-md rounded-3xl border border-[#e5e1d8] bg-white p-8 space-y-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-[#161514] text-[#c88d55] flex items-center justify-center">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Nesanet Studio</p>
            <h1 className="text-2xl font-bold">Admin & Staff Sign In</h1>
          </div>
        </div>

        {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#68645c] mb-1.5">Username, Phone, or Email</label>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="nesanet_admin"
              className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] px-4 py-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#68645c] mb-1.5">Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] px-4 py-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#161514] py-3.5 text-sm font-semibold text-white hover:bg-[#2a2825]"
          >
            {busy ? "Signing In..." : "Sign In to Admin"}
          </button>
        </form>

        <div className="border-t border-[#f0ebe2] pt-3 text-[11px] text-[#8a857c] space-y-1">
          <p className="font-semibold text-[#68645c]">Dev Staff Accounts:</p>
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
