"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Truck } from "lucide-react";
import { useDeliveryAuth } from "@/context/DeliveryAuthContext";

export default function DeliveryLoginPage() {
  const router = useRouter();
  const { login } = useDeliveryAuth();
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
      router.push("/delivery/dashboard");
    } catch (err: any) {
      setError(err.message || "Invalid courier credentials.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[#f6f5f1]">
      <div className="w-full max-w-md rounded-3xl border border-[#e5e1d8] bg-white p-8 space-y-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-[#141413] text-[#c88d55] flex items-center justify-center">
            <Truck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Courier Portal</p>
            <h1 className="text-2xl font-bold text-[#141413]">Delivery Sign In</h1>
          </div>
        </div>

        {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#68645c] mb-1.5">Phone or Username</label>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="rider_abebe or +251911000006"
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
            className="w-full rounded-xl bg-[#141413] py-3.5 text-sm font-semibold text-white hover:bg-[#2a2926]"
          >
            {busy ? "Signing In..." : "Sign In to Deliveries"}
          </button>
        </form>

        <div className="border-t border-[#f0ebe2] pt-3 text-[11px] text-[#8a857c] space-y-1">
          <p>Dev Courier 1: rider_abebe / Delivery123!</p>
          <p>Dev Courier 2: rider_dawit / Delivery123!</p>
        </div>
      </div>
    </div>
  );
}
