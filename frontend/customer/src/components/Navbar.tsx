"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, User } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { mediaUrl } from "@/lib/utils";

export function Navbar() {
  const { settings, cart, user } = useStore();
  const logoSrc = settings?.logo_url ? mediaUrl(settings.logo_url) : "/nitsu-logo.png";

  return (
    <header className="sticky top-0 z-40 border-b border-[#dfd3c5]/80 bg-[#faf5ef]/95 backdrop-blur-md pt-[env(safe-area-inset-top)]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 md:h-18 items-center justify-center md:justify-between gap-4">
          <Link href="/" className="flex items-center justify-center">
            <img
              src={logoSrc}
              alt={settings?.store_name || "NITSU SHAPEWEAR"}
              className="h-10 md:h-12 w-auto object-contain"
            />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-[11px] uppercase tracking-[0.2em] font-medium text-[#1e1915]">
            <Link href="/shop" className="hover:text-[#8d7b67] transition-colors">Shop</Link>
            <Link href="/categories/shapewear" className="hover:text-[#8d7b67] transition-colors">Bodysuits</Link>
            <Link href="/categories/fajas" className="hover:text-[#8d7b67] transition-colors">Fajas</Link>
            <Link href="/track-order" className="hover:text-[#8d7b67] transition-colors">Track Order</Link>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link
              href={user ? "/account" : "/account/login"}
              className="p-2 text-[#1e1915] hover:text-[#8d7b67] transition-colors"
              title={user ? user.full_name : "Account"}
            >
              <User className="h-[18px] w-[18px]" />
            </Link>

            <Link
              href="/cart"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1e1915] hover:text-[#8d7b67] transition-colors"
              aria-label="Bag"
            >
              <ShoppingBag className="h-[18px] w-[18px]" />
              <span>{cart?.total_items || 0}</span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
