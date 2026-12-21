"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Menu, PackageSearch, Search, ShoppingBag, User, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";

export function Navbar() {
  const { settings, cart, user } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      router.push(`/shop?search=${encodeURIComponent(query.trim())}`);
      setSearchOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#e5dfd4] bg-[#faf8f4]/95 backdrop-blur-md">
      <div className="bg-[#141413] text-[#e9e3d9] text-[10px] tracking-[0.24em] uppercase text-center py-2 px-4">
        {settings?.influencer_handle || "@nesanet.studio"} · Complimentary Addis Delivery Over{" "}
        {Number(settings?.free_delivery_threshold_etb || 5000).toLocaleString()} ETB
      </div>

      <div className="mx-auto max-w-[1400px] px-4 sm:px-8 lg:px-12">
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 -ml-2 text-[#141413]"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link href="/" className="font-serif-display text-2xl tracking-[0.04em] font-semibold text-[#141413]">
              {settings?.store_name || "NESANET STUDIO"}
            </Link>
          </div>

          <nav className="hidden lg:flex items-center gap-9 text-[11px] uppercase tracking-[0.2em] font-medium text-[#141413]">
            <Link href="/shop" className="hover:text-[#a66e3e] transition-colors">Collection</Link>
            <Link href="/shop?new_arrival=true" className="hover:text-[#a66e3e] transition-colors">New In</Link>
            <Link href="/categories/outerwear" className="hover:text-[#a66e3e] transition-colors">Outerwear</Link>
            <Link href="/categories/linen-sets" className="hover:text-[#a66e3e] transition-colors">Linen Sets</Link>
            <Link href="/track-order" className="hover:text-[#a66e3e] transition-colors">Track Order</Link>
          </nav>

          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              className="p-2 text-[#141413] hover:text-[#a66e3e] transition-colors"
              aria-label="Search"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            <Link
              href="/track-order"
              className="hidden sm:inline-flex p-2 text-[#141413] hover:text-[#a66e3e] transition-colors"
              title="Track Order"
            >
              <PackageSearch className="h-[18px] w-[18px]" />
            </Link>

            <Link
              href={user ? "/account" : "/account/login"}
              className="p-2 text-[#141413] hover:text-[#a66e3e] transition-colors flex items-center gap-1.5"
              title={user ? user.full_name : "Account"}
            >
              <User className="h-[18px] w-[18px]" />
              {user && <span className="hidden md:inline text-[11px] uppercase tracking-wider font-medium">{user.full_name.split(" ")[0]}</span>}
            </Link>

            <Link
              href="/cart"
              className="inline-flex items-center gap-2 border border-[#141413] px-3.5 py-1.5 text-[11px] uppercase tracking-[0.16em] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#faf8f4] transition-colors"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>{cart?.total_items || 0}</span>
            </Link>
          </div>
        </div>

        {searchOpen && (
          <form onSubmit={handleSearch} className="pb-4 pt-1 flex gap-3 border-t border-[#eee9df]">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search coats, linen sets, dresses..."
              className="flex-1 bg-transparent py-2.5 text-sm focus:outline-none"
              autoFocus
            />
            <button
              type="submit"
              className="bg-[#141413] px-6 py-2 text-[11px] uppercase tracking-[0.2em] text-white hover:bg-[#2c2a27]"
            >
              Search
            </button>
          </form>
        )}

        {mobileOpen && (
          <nav className="lg:hidden border-t border-[#e5dfd4] py-5 flex flex-col gap-3.5 text-xs uppercase tracking-[0.18em] font-medium">
            <Link href="/shop" onClick={() => setMobileOpen(false)}>Collection</Link>
            <Link href="/shop?new_arrival=true" onClick={() => setMobileOpen(false)}>New In</Link>
            <Link href="/categories/outerwear" onClick={() => setMobileOpen(false)}>Outerwear</Link>
            <Link href="/categories/linen-sets" onClick={() => setMobileOpen(false)}>Linen Sets</Link>
            <Link href="/track-order" onClick={() => setMobileOpen(false)}>Track Order</Link>
            <Link href={user ? "/account" : "/account/login"} onClick={() => setMobileOpen(false)}>
              {user ? "My Account" : "Sign In"}
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
