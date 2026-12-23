"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, LayoutGrid, Package, User, X } from "lucide-react";
import { useDeliveryAuth } from "@/context/DeliveryAuthContext";

export function DeliveryShell({ children }: { children: React.ReactNode }) {
  const { user, loading, liveAlert, dismissAlert } = useDeliveryAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/delivery/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-[#706256]">Loading courier portal...</div>;
  }

  const navItems = [
    { href: "/delivery/dashboard", label: "Overview", icon: LayoutGrid },
    { href: "/delivery/assignments", label: "Deliveries", icon: Package },
    { href: "/delivery/profile", label: "Profile", icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col pb-20 sm:pb-8 bg-[#faf5ef]">
      <header className="sticky top-0 z-30 bg-[#231e19] text-[#faf5ef] border-b border-[#8d7b67]/30">
        <div className="mx-auto max-w-3xl px-4 h-16 flex items-center justify-between">
          <Link href="/delivery/dashboard" className="flex items-center gap-3 font-semibold tracking-tight">
            <img src="/nitsu-logo.png" alt="NITSU Shapewear" className="h-10 w-auto object-contain brightness-0 invert" />
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#f0dec8] font-medium">Courier</span>
          </Link>
          <div className="flex items-center gap-4">
            <nav className="hidden sm:flex items-center gap-5 text-xs uppercase tracking-wider">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={pathname.startsWith(item.href) ? "text-[#f0dec8] font-semibold" : "text-[#c8b7a7] hover:text-white"}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <span className="text-xs text-[#c8b7a7]">{user.full_name}</span>
          </div>
        </div>
      </header>

      {liveAlert && (
        <div className="bg-[#8d7b67] text-[#faf5ef] px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 mx-auto max-w-3xl w-full">
            <Bell className="h-4 w-4 shrink-0" />
            <span className="flex-1">{liveAlert}</span>
            <button type="button" onClick={dismissAlert}><X className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      <main className="flex-1 mx-auto max-w-3xl w-full px-4 py-5">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#dfd3c5] grid grid-cols-3 h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                active ? "text-[#1e1915]" : "text-[#a5907d]"
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? "text-[#8d7b67]" : ""}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
