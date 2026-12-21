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
    return <div className="min-h-screen flex items-center justify-center text-sm text-[#68645c]">Loading workspace...</div>;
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
    <div className="min-h-screen flex bg-[#f6f5f2]">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#161514] text-[#f5f2ec] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 px-6 flex items-center justify-between border-b border-[#292724]">
          <div>
            <p className="text-sm font-bold tracking-tight">Nesanet Studio</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#c88d55]">Store Admin</p>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden text-neutral-400">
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
                  active ? "bg-[#c88d55] text-[#141413] font-semibold" : "text-neutral-300 hover:bg-[#24221f] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? "bg-[#141413] text-white" : "bg-[#c88d55] text-[#141413]"}`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#292724] space-y-3">
          <div>
            <p className="text-xs font-semibold truncate">{user.full_name}</p>
            <p className="text-[11px] text-[#c88d55]">{user.role?.name || "Staff"}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/admin/login");
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#36332f] py-2 text-xs font-semibold text-neutral-300 hover:bg-[#24221f] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#e5e1d8] px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 -ml-2">
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block text-xs text-[#68645c]">
            Signed in as <strong className="text-[#141413]">{user.full_name}</strong> ({user.role?.name})
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/admin/notifications"
              className="relative rounded-full border border-[#e5e1d8] p-2 hover:border-[#141413] transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#b87d4b] text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link
              href="/admin/orders"
              className="rounded-full bg-[#141413] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2b2a27]"
            >
              Incoming Orders
            </Link>
          </div>
        </header>

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl bg-[#141413] text-white p-4 shadow-xl border border-[#3a3733] flex items-start gap-3">
            <Bell className="h-5 w-5 text-[#c88d55] shrink-0 mt-0.5" />
            <div className="flex-1 text-xs">
              <p className="font-bold">{toast.title}</p>
              <p className="text-neutral-300 mt-1">{toast.message}</p>
            </div>
            <button type="button" onClick={dismissToast}><X className="h-4 w-4 text-neutral-400" /></button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
