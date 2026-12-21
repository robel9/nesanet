"use client";

import React from "react";
import Link from "next/link";
import { Instagram, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { useStore } from "@/context/StoreContext";

export function Footer() {
  const { settings } = useStore();

  return (
    <footer className="border-t border-[#e6e0d6] bg-[#141413] text-[#faf8f4] mt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <h3 className="font-serif-display text-2xl font-semibold tracking-tight">
              {settings?.store_name || "Nesanet Studio"}
            </h3>
            <p className="mt-3 text-sm text-[#c7c1b8] max-w-md leading-relaxed">
              {settings?.store_description ||
                "Curated limited-drop apparel designed in Addis Ababa with fast courier delivery."}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {settings?.instagram_url && (
                <a
                  href={settings.instagram_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#3a3834] px-4 py-2 text-xs uppercase tracking-wider hover:border-[#b87d4b] hover:text-[#b87d4b] transition-colors"
                >
                  <Instagram className="h-3.5 w-3.5" /> Instagram
                </a>
              )}
              {settings?.tiktok_url && (
                <a
                  href={settings.tiktok_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#3a3834] px-4 py-2 text-xs uppercase tracking-wider hover:border-[#b87d4b] hover:text-[#b87d4b] transition-colors"
                >
                  TikTok
                </a>
              )}
              {settings?.telegram_url && (
                <a
                  href={settings.telegram_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#3a3834] px-4 py-2 text-xs uppercase tracking-wider hover:border-[#b87d4b] hover:text-[#b87d4b] transition-colors"
                >
                  <Send className="h-3.5 w-3.5" /> Telegram
                </a>
              )}
            </div>
          </div>

          <div>
            <h4 className="text-xs uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Navigation</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-[#d6d0c7]">
              <li><Link href="/shop" className="hover:text-white">All Pieces</Link></li>
              <li><Link href="/shop?featured=true" className="hover:text-white">Featured Drop</Link></li>
              <li><Link href="/track-order" className="hover:text-white">Track Your Order</Link></li>
              <li><Link href="/account" className="hover:text-white">Customer Account</Link></li>
              <li><Link href="/cart" className="hover:text-white">Shopping Bag</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Store Support</h4>
            <ul className="mt-4 space-y-3 text-sm text-[#d6d0c7]">
              <li className="flex items-start gap-2.5">
                <Phone className="h-4 w-4 mt-0.5 text-[#b87d4b] shrink-0" />
                <a href={`tel:${settings?.store_phone || "+251911000001"}`} className="hover:text-white">
                  {settings?.store_phone || "+251911000001"}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MessageCircle className="h-4 w-4 mt-0.5 text-[#b87d4b] shrink-0" />
                <a
                  href={`https://wa.me/${(settings?.whatsapp_number || "+251911000001").replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white"
                >
                  WhatsApp Support
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 mt-0.5 text-[#b87d4b] shrink-0" />
                <span>{settings?.store_address || "Bole Medhanialem, Addis Ababa"}</span>
              </li>
              <li className="text-xs text-[#9c958b]">{settings?.business_hours || "Mon - Sat: 9:00 AM - 8:00 PM"}</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[#292724] flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-[#9c958b]">
          <p>© {new Date().getFullYear()} {settings?.store_name || "Nesanet Studio"}. All prices in {settings?.currency || "ETB"}.</p>
          <p>Phone-confirmed orders · Same-day Addis courier delivery</p>
        </div>
      </div>
    </footer>
  );
}
