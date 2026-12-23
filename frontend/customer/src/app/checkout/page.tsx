"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, MapPin, Phone, Truck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatETB, mediaUrl } from "@/lib/utils";
import type { Order } from "@/lib/types";
import { useStore } from "@/context/StoreContext";

export default function CheckoutPage() {
  const { cart, settings, user, sourceChannel, refreshCart } = useStore();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [altPhone, setAltPhone] = useState("");
  const [city, setCity] = useState("Addis Ababa");
  const [subCity, setSubCity] = useState("Bole");
  const [specificAddress, setSpecificAddress] = useState("");
  const [instructions, setInstructions] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "bank_transfer">("cod");
  const [bankName, setBankName] = useState("Commercial Bank of Ethiopia (CBE)");
  const [paymentRef, setPaymentRef] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.full_name || "");
      setPhone((prev) => prev || user.phone_number || "");
      apiFetch<any>("/addresses/", { auth: true })
        .then((res) => {
          const addrs = Array.isArray(res) ? res : res?.results || [];
          const def = addrs.find((a: any) => a.is_default) || addrs[0];
          if (def) {
            setFullName(def.full_name || user.full_name);
            setPhone(def.phone_number || user.phone_number || "");
            setAltPhone(def.alt_phone || "");
            setCity(def.city || "Addis Ababa");
            setSubCity(def.sub_city || "Bole");
            setSpecificAddress(def.specific_address || "");
            setInstructions(def.location_instructions || "");
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const subtotal = Number(cart?.subtotal_etb || 0);

  const deliveryFee = useMemo(() => {
    const threshold = Number(settings?.free_delivery_threshold_etb || 5000);
    if (subtotal >= threshold && threshold > 0) return 0;
    const areas = settings?.supported_delivery_areas || [];
    const match = areas.find(
      (a) =>
        a.area.toLowerCase().includes(subCity.toLowerCase()) ||
        subCity.toLowerCase().includes(a.area.toLowerCase())
    );
    return match ? Number(match.fee_etb) : Number(settings?.default_delivery_fee_etb || 150);
  }, [settings, subCity, subtotal]);

  const total = subtotal + deliveryFee;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!cart || cart.items.length === 0) {
      setError("Your shopping bag is empty.");
      return;
    }
    setSubmitting(true);
    try {
      const order = await apiFetch<Order>("/orders/", {
        method: "POST",
        body: JSON.stringify({
          customer_name: fullName,
          customer_phone: phone,
          customer_alt_phone: altPhone,
          city,
          sub_city: subCity,
          specific_address: specificAddress,
          location_instructions: instructions,
          order_notes: orderNotes,
          payment_method: paymentMethod,
          bank_name: paymentMethod === "bank_transfer" ? bankName : "",
          payment_reference: paymentMethod === "bank_transfer" ? paymentRef : "",
          source_channel: sourceChannel,
        }),
      });
      setPlacedOrder(order);
      await refreshCart();
    } catch (err: any) {
      setError(err.message || "Could not place your order. Please verify your details.");
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-3xl border border-[#dfd3c5] bg-white p-8 sm:p-10 text-center space-y-6">
          <div className="h-14 w-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-[#8d7b67] font-semibold">Order Received</p>
            <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold">Thank you, {placedOrder.customer_name}</h1>
            <p className="text-sm text-[#5d5952]">
              Your order number is <strong className="text-[#1e1915] font-mono">{placedOrder.order_number}</strong>.
              Our store team will call you at <strong>{placedOrder.customer_phone}</strong> shortly to confirm availability and dispatch.
            </p>
          </div>

          <div className="rounded-2xl bg-[#faf5ef] border border-[#dfd3c5] p-5 text-left space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#706256]">Status</span>
              <span className="font-semibold text-[#1e1915]">{placedOrder.status_display}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#706256]">Delivery Address</span>
              <span className="font-medium text-right">{placedOrder.sub_city}, {placedOrder.city}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#706256]">Payment Method</span>
              <span className="font-medium uppercase">{placedOrder.payment_method.replace("_", " ")}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#dfd3c5] text-base font-semibold">
              <span>Total</span>
              <span>{formatETB(placedOrder.total_etb)}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              href={`/track-order?order_number=${encodeURIComponent(placedOrder.order_number)}&phone=${encodeURIComponent(placedOrder.customer_phone)}`}
              className="rounded-full bg-[#1e1915] px-7 py-3.5 text-xs uppercase tracking-[0.16em] font-semibold text-white"
            >
              Track Live Order
            </Link>
            <Link
              href="/shop"
              className="rounded-full border border-[#c8b7a7] px-7 py-3.5 text-xs uppercase tracking-[0.16em] font-semibold text-[#1e1915]"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#dfd3c5]">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#8d7b67] font-semibold">Guest & Registered Checkout</p>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold mt-1">Delivery & Payment</h1>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
        <div className="lg:col-span-7 space-y-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              {error}
            </div>
          )}

          {/* Contact Details */}
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold flex items-center gap-2">
              <Phone className="h-4 w-4 text-[#8d7b67]" /> Contact Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Full Name *</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rahel Mekonnen"
                  className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm focus:outline-none focus:border-[#1e1915]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Phone Number *</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+2519..."
                  className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm focus:outline-none focus:border-[#1e1915]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Alternative Phone (Optional)</label>
                <input
                  value={altPhone}
                  onChange={(e) => setAltPhone(e.target.value)}
                  placeholder="+2519..."
                  className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm focus:outline-none focus:border-[#1e1915]"
                />
              </div>
            </div>
          </div>

          {/* Delivery Address */}
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#8d7b67]" /> Delivery Address
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">City *</label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Sub-City / Area *</label>
                <select
                  value={subCity}
                  onChange={(e) => setSubCity(e.target.value)}
                  className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm"
                >
                  {(settings?.supported_delivery_areas || [
                    { city: "Addis Ababa", area: "Bole", fee_etb: 150 },
                    { city: "Addis Ababa", area: "Kazanchis", fee_etb: 150 },
                    { city: "Addis Ababa", area: "CMC / Ayat", fee_etb: 200 },
                    { city: "Addis Ababa", area: "Sarbet / Old Airport", fee_etb: 150 },
                  ]).map((a) => (
                    <option key={a.area} value={a.area}>
                      {a.area} ({a.fee_etb} ETB)
                    </option>
                  ))}
                  <option value="Other Area">Other Area</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Specific Delivery Address *</label>
                <textarea
                  required
                  rows={2}
                  value={specificAddress}
                  onChange={(e) => setSpecificAddress(e.target.value)}
                  placeholder="Street, building name, floor, apartment..."
                  className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Location / Landmark Instructions</label>
                <input
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Near landmark, gate code..."
                  className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#706256] mb-1.5">Order Notes</label>
                <input
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Preferred call time, gift note..."
                  className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-4 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#8d7b67]" /> Payment Method
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod("cod")}
                className={`rounded-xl border p-4 text-left transition-all ${
                  paymentMethod === "cod" ? "border-[#1e1915] bg-[#faf5ef] ring-1 ring-[#1e1915]" : "border-[#c8b7a7]"
                }`}
              >
                <p className="text-sm font-semibold">Cash on Delivery</p>
                <p className="text-xs text-[#706256] mt-1">Pay in cash when our courier delivers your order.</p>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("bank_transfer")}
                className={`rounded-xl border p-4 text-left transition-all ${
                  paymentMethod === "bank_transfer" ? "border-[#1e1915] bg-[#faf5ef] ring-1 ring-[#1e1915]" : "border-[#c8b7a7]"
                }`}
              >
                <p className="text-sm font-semibold">Bank Transfer</p>
                <p className="text-xs text-[#706256] mt-1">Transfer to our store bank account (verified by staff).</p>
              </button>
            </div>

            {paymentMethod === "bank_transfer" && (
              <div className="rounded-xl bg-[#faf5ef] border border-[#dfd3c5] p-4 space-y-3 text-xs">
                <p className="font-semibold uppercase tracking-wider text-[#8d7b67]">Store Bank Accounts</p>
                <div className="space-y-1.5 text-[#3a3834]">
                  {(settings?.payment_methods_config?.bank_transfer?.banks || [
                    { bank: "Commercial Bank of Ethiopia (CBE)", account: "1000456789123", name: "NITSU SHAPEWEAR" },
                  ]).map((b: any) => (
                    <p key={b.account}>
                      <strong>{b.bank}</strong>: {b.account} ({b.name})
                    </p>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <input
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Bank Used"
                    className="rounded-lg border border-[#c8b7a7] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Transaction / Reference Number"
                    className="rounded-lg border border-[#c8b7a7] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Summary */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-5 sticky top-24">
            <h2 className="font-serif-display text-2xl font-semibold">Order Summary</h2>
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {(cart?.items || []).map((item) => (
                <div key={item.id} className="flex items-center gap-3 text-sm">
                  <div className="h-14 w-12 rounded-lg bg-[#f0dec8] overflow-hidden shrink-0">
                    {item.image_url && <img src={mediaUrl(item.image_url)} alt={item.product_name} className="h-full w-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{item.product_name}</p>
                    <p className="text-xs text-[#706256]">{item.size} · {item.color} · Qty {item.quantity}</p>
                  </div>
                  <p className="font-semibold shrink-0">{formatETB(item.subtotal_etb)}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-[#f0ebe2] pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#706256]">Product Subtotal</span>
                <span>{formatETB(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#706256] inline-flex items-center gap-1.5"><Truck className="h-3.5 w-3.5" /> Delivery Fee</span>
                <span>{deliveryFee === 0 ? "Free" : formatETB(deliveryFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#706256]">Discount</span>
                <span>0 ETB</span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#dfd3c5] text-base font-semibold">
                <span>Final Total</span>
                <span>{formatETB(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !cart?.items?.length}
              className="w-full rounded-full bg-[#1e1915] px-6 py-4 text-xs uppercase tracking-[0.18em] font-semibold text-white hover:bg-[#2d2b28] disabled:opacity-45 transition-colors"
            >
              {submitting ? "Placing Order..." : `Place Order · ${formatETB(total)}`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
