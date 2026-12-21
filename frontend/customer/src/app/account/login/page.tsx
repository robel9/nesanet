"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/context/StoreContext";

export default function CustomerLoginPage() {
  const router = useRouter();
  const { login } = useStore();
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
      router.push("/account");
    } catch (err: any) {
      setError(err.message || "Invalid credentials.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-3xl border border-[#e6e0d6] bg-white p-8 space-y-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Welcome Back</p>
          <h1 className="font-serif-display text-3xl font-semibold mt-1">Sign In</h1>
          <p className="text-xs text-[#6e6a63] mt-1">Manage your saved addresses and track all orders.</p>
        </div>

        {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6e6a63] mb-1.5">Phone or Email</label>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="+251911000008"
              className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6e6a63] mb-1.5">Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] px-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-[#141413] py-3.5 text-xs uppercase tracking-[0.16em] font-semibold text-white hover:bg-[#2d2b28]"
          >
            {busy ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <div className="text-center text-xs text-[#6e6a63] space-y-2 pt-2 border-t border-[#f0ebe2]">
          <p>
            New customer?{" "}
            <Link href="/account/register" className="font-semibold text-[#141413] underline">
              Create an account
            </Link>
          </p>
          <p className="text-[11px] text-[#8e887e]">Dev Demo: +251911000008 / Customer123!</p>
        </div>
      </div>
    </div>
  );
}
