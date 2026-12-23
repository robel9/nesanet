"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid2x2, Home, PackageSearch, ShoppingBag, User } from "lucide-react";
import { useStore } from "@/context/StoreContext";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { cart } = useStore();
  const bagCount = cart?.total_items || 0;

  const tabs = [
    { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
    {
      href: "/shop",
      label: "Shop",
      icon: Grid2x2,
      match: (p: string) => p.startsWith("/shop") || p.startsWith("/categories") || p.startsWith("/products"),
    },
    { href: "/cart", label: "Bag", icon: ShoppingBag, match: (p: string) => p.startsWith("/cart") || p.startsWith("/checkout"), badge: bagCount },
    { href: "/track-order", label: "Track", icon: PackageSearch, match: (p: string) => p.startsWith("/track-order") },
    { href: "/account", label: "Account", icon: User, match: (p: string) => p.startsWith("/account") },
  ];

  return (
    <nav
      aria-label="Mobile App Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-[#dfd3c5] bg-[#faf5ef]/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.match(pathname);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium tracking-wide transition-transform active:scale-90 ${
                active ? "text-[#1e1915] font-semibold" : "text-[#8d7b67]"
              }`}
            >
              <div className="relative">
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.2]" : "stroke-[1.7]"}`} />
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-[#8d7b67] text-[#faf5ef] text-[9px] font-bold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
              {active && <span className="absolute top-0 h-0.5 w-6 rounded-full bg-[#8d7b67]" />}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
