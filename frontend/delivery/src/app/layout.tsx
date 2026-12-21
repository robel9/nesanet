import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { DeliveryAuthProvider } from "@/context/DeliveryAuthContext";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Nesanet Courier | Delivery Personnel Portal",
  description: "Mobile-first delivery dashboard for Nesanet Studio couriers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="min-h-screen bg-[#f6f5f1] text-[#141413]">
        <DeliveryAuthProvider>{children}</DeliveryAuthProvider>
      </body>
    </html>
  );
}
