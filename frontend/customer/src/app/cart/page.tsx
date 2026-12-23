"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatETB, mediaUrl } from "@/lib/utils";

export default function CartPage() {
  const { cart, settings, updateCartItem, removeCartItem } = useStore();
  const items = cart?.items || [];
  const subtotal = Number(cart?.subtotal_etb || 0);
  const freeThreshold = Number(settings?.free_delivery_threshold_etb || 5000);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold pb-6 border-b border-[#dfd3c5]">
        Shopping Bag ({cart?.total_items || 0})
      </h1>

      {items.length === 0 ? (
        <div className="py-20 text-center space-y-5">
          <ShoppingBag className="h-12 w-12 mx-auto text-[#8d7b67]" />
          <div className="space-y-1">
            <h2 className="font-serif-display text-2xl">Your bag is empty</h2>
            <p className="text-sm text-[#706256]">Explore our latest drop and curated wardrobe pieces.</p>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 rounded-full bg-[#1e1915] px-7 py-3 text-xs uppercase tracking-[0.16em] font-semibold text-white"
          >
            Continue Shopping <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
          <div className="lg:col-span-8 space-y-3 sm:space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-row gap-3.5 sm:gap-4 rounded-2xl border border-[#dfd3c5] bg-white p-3.5 sm:p-5"
              >
                <Link
                  href={`/products/${item.product_slug}`}
                  className="h-24 w-20 sm:h-28 sm:w-24 shrink-0 overflow-hidden rounded-xl bg-[#f0dec8] border border-[#dfd3c5]"
                >
                  {item.image_url && (
                    <img src={mediaUrl(item.image_url)} alt={item.product_name} className="h-full w-full object-cover" />
                  )}
                </Link>

                <div className="flex-1 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Link href={`/products/${item.product_slug}`} className="font-medium text-[#1e1915] hover:text-[#8d7b67]">
                        {item.product_name}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#706256]">
                        <span>Size: <strong className="text-[#1e1915]">{item.size}</strong></span>
                        <span className="inline-flex items-center gap-1.5">
                          Color:
                          <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: item.color_hex }} />
                          <strong className="text-[#1e1915]">{item.color}</strong>
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#706256]">Unit: {formatETB(item.unit_price_etb)}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="p-2 text-[#8e887e] hover:text-red-600 transition-colors"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-full border border-[#c8b7a7] bg-[#faf5ef] px-1.5 py-0.5">
                      <button
                        type="button"
                        onClick={() => updateCartItem(item.id, item.quantity - 1)}
                        className="p-1.5 text-[#1e1915]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.available_quantity}
                        onClick={() => updateCartItem(item.id, item.quantity + 1)}
                        className="p-1.5 text-[#1e1915] disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-[#1e1915]">{formatETB(item.subtotal_etb)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-5 sticky top-24">
              <h2 className="font-serif-display text-2xl font-semibold">Order Summary</h2>

              <div className="space-y-2.5 text-sm border-b border-[#f0ebe2] pb-4">
                <div className="flex justify-between">
                  <span className="text-[#706256]">Subtotal</span>
                  <span className="font-medium">{formatETB(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#706256]">Delivery</span>
                  <span className="text-[#706256]">
                    {subtotal >= freeThreshold ? "Free Delivery" : "Calculated at checkout"}
                  </span>
                </div>
              </div>

              <div className="flex justify-between text-base font-semibold">
                <span>Estimated Total</span>
                <span>{formatETB(subtotal)}</span>
              </div>

              <div className="space-y-2.5 pt-2">
                <Link
                  href="/checkout"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#1e1915] px-6 py-3.5 text-xs uppercase tracking-[0.16em] font-semibold text-white hover:bg-[#2d2b28] transition-colors"
                >
                  Proceed to Checkout <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/shop"
                  className="w-full inline-flex items-center justify-center rounded-full border border-[#c8b7a7] px-6 py-3 text-xs uppercase tracking-[0.16em] font-semibold text-[#1e1915] hover:border-[#1e1915] transition-colors"
                >
                  Continue Shopping
                </Link>
              </div>
            </div>
          </div>

          {/* Sticky Mobile App Checkout Bar */}
          <div className="md:hidden fixed bottom-16 inset-x-0 z-40 border-t border-[#dfd3c5] bg-[#faf5ef]/95 backdrop-blur-lg px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#706256]">Subtotal</p>
              <p className="text-base font-bold text-[#1e1915]">{formatETB(subtotal)}</p>
            </div>
            <Link
              href="/checkout"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1e1915] px-7 py-3 text-xs uppercase tracking-[0.16em] font-semibold text-white active:scale-95 transition-transform"
            >
              Checkout <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
