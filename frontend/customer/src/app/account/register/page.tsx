"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/context/StoreContext";

export default function CustomerRegisterPage() {
  const router = useRouter();
  const { register } = useStore();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await register({ full_name: fullName, phone_number: phone, email, password });
      router.push("/account");
    } catch (err: any) {
      setError(err.message || "Could not create account.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-3xl border border-[#dfd3c5] bg-white p-8 space-y-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#8d7b67] font-semibold">Join NITSU SHAPEWEAR</p>
          <h1 className="font-serif-display text-3xl font-semibold mt-1">Create Account</h1>
          <p className="text-xs text-[#706256] mt-1">Save addresses and view your complete order history.</p>
        </div>

        {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Full Name</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Phone Number</label>
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+2519..." className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Email (Optional)</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Password (Min 6 chars)</label>
            <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm" />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-[#1e1915] py-3.5 text-xs uppercase tracking-[0.16em] font-semibold text-white hover:bg-[#2d2b28]"
          >
            {busy ? "Creating..." : "Create Account"}
          </button>
        </form>

        <p className="text-center text-xs text-[#706256]">
          Already registered?{" "}
          <Link href="/account/login" className="font-semibold text-[#1e1915] underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
