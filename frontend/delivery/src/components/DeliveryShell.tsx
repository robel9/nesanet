"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, LayoutGrid, Package, Truck, User, X } from "lucide-react";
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
    return <div className="min-h-screen flex items-center justify-center text-sm text-[#68645c]">Loading courier portal...</div>;
  }

  const navItems = [
    { href: "/delivery/dashboard", label: "Overview", icon: LayoutGrid },
    { href: "/delivery/assignments", label: "Deliveries", icon: Package },
    { href: "/delivery/profile", label: "Profile", icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col pb-20 sm:pb-8">
      <header className="sticky top-0 z-30 bg-[#141413] text-white border-b border-[#2b2a27]">
        <div className="mx-auto max-w-3xl px-4 h-14 flex items-center justify-between">
          <Link href="/delivery/dashboard" className="flex items-center gap-2 font-semibold tracking-tight">
            <Truck className="h-5 w-5 text-[#c88d55]" />
            <span>Nesanet Courier</span>
          </Link>
          <div className="flex items-center gap-4">
            <nav className="hidden sm:flex items-center gap-5 text-xs uppercase tracking-wider">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={pathname.startsWith(item.href) ? "text-[#c88d55] font-semibold" : "text-neutral-300 hover:text-white"}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <span className="text-xs text-neutral-300">{user.full_name}</span>
          </div>
        </div>
      </header>

      {liveAlert && (
        <div className="bg-[#c88d55] text-[#141413] px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 mx-auto max-w-3xl w-full">
            <Bell className="h-4 w-4 shrink-0" />
            <span className="flex-1">{liveAlert}</span>
            <button type="button" onClick={dismissAlert}><X className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      <main className="flex-1 mx-auto max-w-3xl w-full px-4 py-5">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#e5e1d8] grid grid-cols-3 h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                active ? "text-[#141413]" : "text-[#8a857c]"
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? "text-[#b87d4b]" : ""}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
