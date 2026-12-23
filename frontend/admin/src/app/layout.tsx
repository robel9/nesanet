import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AdminAuthProvider } from "@/context/AdminAuthContext";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "NITSU SHAPEWEAR | Admin & Store Management",
  description: "Centralized e-commerce, order confirmation, inventory, staff RBAC, and delivery operations for NITSU Shapewear.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="min-h-screen bg-[#faf5ef] text-[#1e1915]">
        <AdminAuthProvider>{children}</AdminAuthProvider>
      </body>
    </html>
  );
}
