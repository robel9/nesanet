import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatETB(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "0 ETB";
  return `${num.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ETB`;
}

export function mediaUrl(path?: string | null): string {
  if (!path) return "";
  if (path.startsWith("/products/") || path === "/nitsu-logo.png") return path;
  if (path.startsWith("http://") || path.startsWith("https://")) {
    if (
      typeof window !== "undefined" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1" &&
      path.includes("localhost:8200/media/products/")
    ) {
      const filename = path.split("/media/products/")[1];
      if (filename) return `/products/${filename}`;
    }
    return path;
  }
  const base = process.env.NEXT_PUBLIC_MEDIA_URL || "http://localhost:8200";
  return `${base}${path.startsWith("/") ? "" : "/"}${path}`;
}
