"use client";

import React from "react";
import Link from "next/link";
import { useStore } from "@/context/StoreContext";
import { mediaUrl } from "@/lib/utils";

export function Footer() {
  const { settings } = useStore();
  const logoSrc = settings?.logo_url ? mediaUrl(settings.logo_url) : "/nitsu-logo.png";

  return (
    <footer className="hidden md:block border-t border-[#dfd3c5] bg-[#faf5ef] text-[#1e1915] mt-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="flex items-center gap-4">
            <img
              src={logoSrc}
              alt={settings?.store_name || "NITSU SHAPEWEAR"}
              className="h-12 w-auto object-contain"
            />
            <p className="text-xs text-[#706256] max-w-xs">
              {settings?.store_address || "Addis Ababa, Ethiopia"} · {settings?.store_phone || "+251911000001"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[11px] uppercase tracking-[0.18em] text-[#706256]">
            <Link href="/shop" className="hover:text-[#1e1915]">Shop</Link>
            <Link href="/track-order" className="hover:text-[#1e1915]">Track Order</Link>
            <Link href="/account" className="hover:text-[#1e1915]">Account</Link>
            {settings?.instagram_url && (
              <a href={settings.instagram_url} target="_blank" rel="noreferrer" className="hover:text-[#1e1915]">
                Instagram
              </a>
            )}
            {settings?.tiktok_url && (
              <a href={settings.tiktok_url} target="_blank" rel="noreferrer" className="hover:text-[#1e1915]">
                TikTok
              </a>
            )}
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#dfd3c5]/70 flex flex-col sm:flex-row justify-between gap-2 text-[11px] text-[#a5907d]">
          <span>© {new Date().getFullYear()} {settings?.store_name || "NITSU SHAPEWEAR"}</span>
          <span>All prices in {settings?.currency || "ETB"}</span>
        </div>
      </div>
    </footer>
  );
}
