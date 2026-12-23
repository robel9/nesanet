"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { FALLBACK_PRODUCTS } from "@/lib/fallbackCatalog";
import { mediaUrl } from "@/lib/utils";
import type { Product } from "@/lib/types";
import { ProductCard } from "@/components/ProductCard";

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [slideIdx, setSlideIdx] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    apiFetch<{ results: Product[] }>("/products/")
      .then((d) => {
        const list = d.results || [];
        setProducts(list.length > 0 ? list : FALLBACK_PRODUCTS);
      })
      .catch(() => setProducts(FALLBACK_PRODUCTS));
  }, []);

  const slides = products
    .filter((p) => Boolean(p.primary_image))
    .slice(0, 3)
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      image: p.primary_image as string,
    }));

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [slides.length]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || slides.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (diff > 40) {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    } else if (diff < -40) {
      setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length);
    }
    touchStartX.current = null;
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      {/* Minimal Editorial Hero with 3-Image Slider */}
      <section className="py-6 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center border-b border-[#dfd3c5]">
        <div className="order-2 lg:order-1 lg:col-span-6 space-y-4 sm:space-y-6">
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#8d7b67] font-medium">
            NITSU SHAPEWEAR
          </p>
          <h1 className="font-serif-display text-3xl sm:text-5xl lg:text-6xl font-medium tracking-tight leading-[1.04] text-[#1e1915]">
            Second-Skin Sculpt &amp; Poise
          </h1>
          <p className="text-sm sm:text-base text-[#706256] max-w-md leading-relaxed">
            Seamless compression bodysuits, waist trainers, and full-contour shapewear crafted for comfort and confidence.
          </p>
          <div className="pt-1 flex gap-3">
            <Link
              href="/shop"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-[#1e1915] px-7 py-3.5 text-[11px] uppercase tracking-[0.2em] font-medium text-[#faf5ef] hover:bg-[#8d7b67] active:scale-95 transition-all"
            >
              Shop Collection <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* 3-Image Sliding Showcase */}
        <div className="order-1 lg:order-2 lg:col-span-6">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative aspect-[4/4.3] sm:aspect-[4/5] w-full max-w-md mx-auto overflow-hidden rounded-2xl border border-[#dfd3c5] bg-white select-none"
          >
            {slides.length === 0 ? (
              <div className="h-full w-full bg-[#f0dec8]/35 animate-pulse" />
            ) : (
              <>
                <div
                  className="flex h-full transition-transform duration-700 ease-out"
                  style={{ transform: `translateX(-${slideIdx * 100}%)` }}
                >
                  {slides.map((s) => (
                    <Link
                      key={s.id}
                      href={`/products/${s.slug}`}
                      className="w-full h-full shrink-0 block"
                    >
                      <img
                        src={mediaUrl(s.image)}
                        alt={s.name}
                        className="h-full w-full object-cover object-top"
                      />
                    </Link>
                  ))}
                </div>

                {slides.length > 1 && (
                  <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-2">
                    {slides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlideIdx(idx)}
                        aria-label={`Slide ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === slideIdx ? "w-6 bg-[#1e1915]" : "w-1.5 bg-[#1e1915]/30"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* 2-Column Mobile App Grid -> 3-Column Desktop Grid */}
      <section className="py-10 sm:py-16 space-y-6 sm:space-y-8">
        <div className="flex items-end justify-between">
          <h2 className="font-serif-display text-2xl sm:text-3xl font-medium text-[#1e1915]">Collection</h2>
          <Link href="/shop" className="text-[11px] uppercase tracking-[0.18em] text-[#8d7b67] hover:text-[#1e1915]">
            View All ({products.length})
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-8">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="aspect-[3/4] rounded-xl bg-[#f0dec8]/35 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-8">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
