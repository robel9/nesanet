"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { user, loading, unreadCount, toast, dismissToast, hasPerm, logout } = useAdminAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/admin/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-[#706256]">Loading workspace...</div>;
  }

  const navLinks = [
    { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, show: true },
    { href: "/admin/orders", label: "Orders", icon: ShoppingBag, show: hasPerm("orders.view") || hasPerm("orders.confirm") || hasPerm("orders.prepare") },
    { href: "/admin/products", label: "Products", icon: Package, show: hasPerm("products.view") || hasPerm("products.manage") },
    { href: "/admin/categories", label: "Categories", icon: FolderTree, show: hasPerm("products.view") || hasPerm("products.manage") },
    { href: "/admin/customers", label: "Customers", icon: Users, show: hasPerm("customers.view") || hasPerm("customers.manage") },
    { href: "/admin/delivery", label: "Delivery", icon: Truck, show: hasPerm("delivery.view") || hasPerm("delivery.manage") || hasPerm("orders.assign_delivery") },
    { href: "/admin/staff", label: "Staff", icon: UserCog, show: hasPerm("staff.manage") },
    { href: "/admin/roles", label: "Roles & Perms", icon: ShieldCheck, show: hasPerm("roles.manage") },
    { href: "/admin/reports", label: "Reports", icon: BarChart3, show: hasPerm("reports.view") },
    { href: "/admin/notifications", label: "Notifications", icon: Bell, show: true, badge: unreadCount },
    { href: "/admin/settings", label: "Store Settings", icon: Settings, show: hasPerm("settings.manage") },
  ].filter((item) => item.show);

  return (
    <div className="min-h-screen flex bg-[#faf5ef]">
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar in Deep Warm Umber */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#231e19] text-[#faf5ef] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-20 px-6 flex items-center justify-between border-b border-[#3b332b]">
          <Link href="/admin/dashboard" className="flex items-center gap-3">
            <img src="/nitsu-logo.png" alt="NITSU Shapewear" className="h-11 w-auto object-contain brightness-0 invert" />
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#f0dec8] font-semibold">Atelier Admin</p>
            </div>
          </Link>
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden text-[#c8b7a7]">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/admin/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium transition-colors ${
                  active ? "bg-[#f0dec8] text-[#1e1915] font-semibold" : "text-[#c8b7a7] hover:bg-[#332c25] hover:text-[#faf5ef]"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? "bg-[#1e1915] text-[#faf5ef]" : "bg-[#8d7b67] text-[#faf5ef]"}`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#3b332b] space-y-3">
          <div>
            <p className="text-xs font-semibold truncate">{user.full_name}</p>
            <p className="text-[11px] text-[#f0dec8]">{user.role?.name || "Staff"}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/admin/login");
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#4a4036] py-2 text-xs font-semibold text-[#c8b7a7] hover:bg-[#332c25] hover:text-[#faf5ef]"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white/90 backdrop-blur border-b border-[#dfd3c5] px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 -ml-2">
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block text-xs text-[#706256]">
            NITSU Shapewear · Signed in as <strong className="text-[#1e1915]">{user.full_name}</strong> ({user.role?.name})
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/admin/notifications"
              className="relative rounded-full border border-[#dfd3c5] p-2 hover:border-[#8d7b67] transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#8d7b67] text-[10px] font-bold text-[#faf5ef] flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link
              href="/admin/orders"
              className="rounded-full bg-[#8d7b67] px-4 py-1.5 text-xs font-semibold text-[#faf5ef] hover:bg-[#1e1915] transition-colors"
            >
              Incoming Orders
            </Link>
          </div>
        </header>

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl bg-[#231e19] text-[#faf5ef] p-4 shadow-xl border border-[#8d7b67] flex items-start gap-3">
            <Bell className="h-5 w-5 text-[#f0dec8] shrink-0 mt-0.5" />
            <div className="flex-1 text-xs">
              <p className="font-bold">{toast.title}</p>
              <p className="text-[#c8b7a7] mt-1">{toast.message}</p>
            </div>
            <button type="button" onClick={dismissToast}><X className="h-4 w-4 text-[#c8b7a7]" /></button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
