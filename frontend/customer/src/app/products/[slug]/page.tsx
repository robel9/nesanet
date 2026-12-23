"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, Minus, Plus, ShieldCheck, ShoppingBag, Truck, Zap } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { FALLBACK_PRODUCTS } from "@/lib/fallbackCatalog";
import { formatETB, mediaUrl } from "@/lib/utils";
import type { Product, ProductVariant } from "@/lib/types";
import { useStore } from "@/context/StoreContext";

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { addToCart } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string>("");
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch<Product>(`/products/${slug}/`)
      .then((data) => {
        setProduct(data);
        setActiveImage(data.primary_image || data.images?.[0]?.image_url || "");
        const firstInStock = data.variants?.find((v) => v.is_in_stock) || data.variants?.[0];
        if (firstInStock) {
          setSelectedSize(firstInStock.size);
          setSelectedColor(firstInStock.color);
        }
      })
      .catch(() => {
        const fb = FALLBACK_PRODUCTS.find((p) => p.slug === slug) || null;
        setProduct(fb);
        if (fb) {
          setActiveImage(fb.primary_image || fb.images?.[0]?.image_url || "");
          const firstInStock = fb.variants?.find((v) => v.is_in_stock) || fb.variants?.[0];
          if (firstInStock) {
            setSelectedSize(firstInStock.size);
            setSelectedColor(firstInStock.color);
          }
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const variants = product?.variants || [];

  const uniqueSizes = useMemo(() => Array.from(new Set(variants.map((v) => v.size))), [variants]);
  const uniqueColors = useMemo(() => {
    const map = new Map<string, string>();
    variants.forEach((v) => map.set(v.color, v.color_hex));
    return Array.from(map.entries()).map(([color, color_hex]) => ({ color, color_hex }));
  }, [variants]);

  const selectedVariant: ProductVariant | undefined = useMemo(
    () => variants.find((v) => v.size === selectedSize && v.color === selectedColor),
    [variants, selectedSize, selectedColor]
  );

  const isComboAvailable = (s: string, c: string) => {
    const v = variants.find((item) => item.size === s && item.color === c);
    return Boolean(v && v.is_in_stock);
  };

  const handleSizeSelect = (s: string) => {
    setSelectedSize(s);
    if (!isComboAvailable(s, selectedColor)) {
      const alt = variants.find((v) => v.size === s && v.is_in_stock) || variants.find((v) => v.size === s);
      if (alt) setSelectedColor(alt.color);
    }
    setQuantity(1);
    setFeedback(null);
  };

  const handleColorSelect = (c: string) => {
    setSelectedColor(c);
    if (!isComboAvailable(selectedSize, c)) {
      const alt = variants.find((v) => v.color === c && v.is_in_stock) || variants.find((v) => v.color === c);
      if (alt) setSelectedSize(alt.size);
    }
    setQuantity(1);
    setFeedback(null);
  };

  const handleAddToCart = async (goCheckout = false) => {
    if (!selectedVariant || !selectedVariant.is_in_stock) {
      setFeedback({ type: "err", msg: "This size and color combination is currently out of stock." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await addToCart(selectedVariant.id, quantity);
      if (goCheckout) {
        router.push("/checkout");
      } else {
        setFeedback({ type: "ok", msg: "Added to your shopping bag." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", msg: err.message || "Could not add item to bag." });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm">Loading product...</div>;
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center space-y-4">
        <h1 className="font-serif-display text-3xl">Product Not Found</h1>
        <Link href="/shop" className="inline-block rounded-full bg-[#1e1915] px-6 py-2.5 text-xs uppercase tracking-wider text-white">
          Return to Shop
        </Link>
      </div>
    );
  }

  const maxQty = selectedVariant?.available_quantity || 0;
  const displayPrice = selectedVariant?.unit_price_etb || product.effective_price_etb;
  const hasDiscount = product.discount_price_etb !== null && Number(product.discount_price_etb) < Number(product.price_etb);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Link href="/shop" className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#706256] hover:text-[#1e1915]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Collection
      </Link>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* 3D Interactive Product Stage */}
        <div className="lg:col-span-7 space-y-4" style={{ perspective: "1200px" }}>
          <div className="aspect-[3/4] w-full overflow-hidden rounded-3xl border border-[#dfd3c5] bg-white shadow-[0_32px_70px_-20px_rgba(30,25,21,0.22)] transition-transform duration-500 hover:scale-[1.01]">
            {activeImage ? (
              <img src={mediaUrl(activeImage)} alt={product.name} className="h-full w-full object-cover object-top" />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[#706256]">{product.name}</div>
            )}
          </div>
          {product.images && product.images.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.image_url)}
                  className={`aspect-square overflow-hidden rounded-2xl border-2 transition-all hover:-translate-y-0.5 ${
                    activeImage === img.image_url ? "border-[#8d7b67] shadow-md" : "border-[#dfd3c5]"
                  }`}
                >
                  <img src={mediaUrl(img.image_url)} alt={img.alt_text} className="h-full w-full object-cover object-top" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.16em] text-[#706256]">
              <span>{product.category_name}</span>
              <span>SKU: {selectedVariant?.variant_sku || product.sku}</span>
            </div>
            <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold mt-2 text-[#1e1915]">{product.name}</h1>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-2xl font-semibold text-[#1e1915]">{formatETB(displayPrice)}</span>
              {hasDiscount && (
                <span className="text-base text-[#8e887e] line-through">{formatETB(product.price_etb)}</span>
              )}
            </div>
          </div>

          <p className="text-sm text-[#4a4640] leading-relaxed">{product.description || product.short_description}</p>

          {/* Color Selector */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider font-semibold text-[#706256]">Color</span>
              <span className="font-medium text-[#1e1915]">{selectedColor}</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {uniqueColors.map((c) => {
                const hasAnyStock = variants.some((v) => v.color === c.color && v.is_in_stock);
                const selected = selectedColor === c.color;
                return (
                  <button
                    key={c.color}
                    type="button"
                    onClick={() => handleColorSelect(c.color)}
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-all ${
                      selected
                        ? "border-[#1e1915] bg-[#1e1915] text-white"
                        : "border-[#c8b7a7] bg-white text-[#1e1915] hover:border-[#1e1915]"
                    } ${!hasAnyStock ? "opacity-45" : ""}`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: c.color_hex }}
                    />
                    {c.color}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider font-semibold text-[#706256]">Size</span>
              {selectedVariant && (
                <span className={selectedVariant.is_in_stock ? "text-emerald-700 font-medium" : "text-red-600 font-medium"}>
                  {selectedVariant.is_in_stock
                    ? `${selectedVariant.available_quantity} in stock`
                    : "Unavailable in this combination"}
                </span>
              )}
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {uniqueSizes.map((s) => {
                const available = isComboAvailable(s, selectedColor);
                const selected = selectedSize === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSizeSelect(s)}
                    className={`rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                      selected
                        ? "border-[#1e1915] bg-[#1e1915] text-white"
                        : available
                        ? "border-[#c8b7a7] bg-white text-[#1e1915] hover:border-[#1e1915]"
                        : "border-[#dfd3c5] bg-[#f3efe8] text-[#9b958b] line-through"
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <div className="inline-flex items-center rounded-full border border-[#c8b7a7] bg-white px-2 py-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="p-2 text-[#1e1915] disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-semibold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, maxQty), q + 1))}
                  disabled={quantity >= maxQty}
                  className="p-2 text-[#1e1915] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="text-xs text-[#706256]">
                {maxQty > 0 ? `Max ${maxQty} available` : "Currently unavailable"}
              </span>
            </div>

            {feedback && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between ${
                  feedback.type === "ok"
                    ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
                    : "bg-red-50 text-red-900 border border-red-200"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {feedback.type === "ok" && <Check className="h-4 w-4" />}
                  {feedback.msg}
                </span>
                {feedback.type === "ok" && (
                  <Link href="/cart" className="underline font-semibold">
                    View Bag
                  </Link>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={busy || !selectedVariant?.is_in_stock}
                onClick={() => handleAddToCart(false)}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#1e1915] bg-white px-6 py-3.5 text-xs uppercase tracking-[0.16em] font-semibold text-[#1e1915] hover:bg-[#1e1915] hover:text-white disabled:opacity-45 transition-colors"
              >
                <ShoppingBag className="h-4 w-4" />
                {selectedVariant?.is_in_stock ? "Add to Cart" : "Out of Stock"}
              </button>
              <button
                type="button"
                disabled={busy || !selectedVariant?.is_in_stock}
                onClick={() => handleAddToCart(true)}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1e1915] px-6 py-3.5 text-xs uppercase tracking-[0.16em] font-semibold text-white hover:bg-[#2d2b28] disabled:opacity-45 transition-colors"
              >
                <Zap className="h-4 w-4" /> Buy Now
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-4 space-y-2.5 text-xs text-[#5d5952] mb-16 md:mb-0">
            <div className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 text-[#8d7b67]" />
              <span>Same-day Addis Ababa delivery after phone confirmation.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#8d7b67]" />
              <span>Pay via Cash on Delivery or verified Bank Transfer.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile App Sticky Bottom Purchase Bar */}
      <div className="md:hidden fixed bottom-16 inset-x-0 z-40 border-t border-[#dfd3c5] bg-[#faf5ef]/95 backdrop-blur-lg px-4 py-3 flex items-center gap-2.5">
        <div className="min-w-0 pr-1">
          <p className="text-[10px] uppercase tracking-wider text-[#706256] truncate">{selectedSize} · {selectedColor}</p>
          <p className="text-sm font-bold text-[#1e1915]">{formatETB(displayPrice)}</p>
        </div>
        <button
          type="button"
          disabled={busy || !selectedVariant?.is_in_stock}
          onClick={() => handleAddToCart(false)}
          className="flex-1 rounded-full border border-[#1e1915] bg-white py-2.5 text-[11px] uppercase tracking-wider font-semibold text-[#1e1915] disabled:opacity-45 active:scale-95 transition-transform"
        >
          {selectedVariant?.is_in_stock ? "Add to Bag" : "Sold Out"}
        </button>
        <button
          type="button"
          disabled={busy || !selectedVariant?.is_in_stock}
          onClick={() => handleAddToCart(true)}
          className="flex-1 rounded-full bg-[#1e1915] py-2.5 text-[11px] uppercase tracking-wider font-semibold text-white disabled:opacity-45 active:scale-95 transition-transform"
        >
          Buy Now
        </button>
      </div>
    </div>
  );
}
