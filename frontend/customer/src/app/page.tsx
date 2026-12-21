"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Instagram } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { mediaUrl } from "@/lib/utils";
import type { Category, Product } from "@/lib/types";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "@/components/ProductCard";

export default function HomePage() {
  const { settings } = useStore();
  const [featured, setFeatured] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [trending, setTrending] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    apiFetch<{ results: Product[] }>("/products/?featured=true").then((d) => setFeatured(d.results || [])).catch(() => {});
    apiFetch<{ results: Product[] }>("/products/?new_arrival=true").then((d) => setNewArrivals(d.results || [])).catch(() => {});
    apiFetch<{ results: Product[] }>("/products/?trending=true").then((d) => setTrending(d.results || [])).catch(() => {});
    apiFetch<{ results: Product[] }>("/products/?best_seller=true").then((d) => setBestSellers(d.results || [])).catch(() => {});
    apiFetch<Category[]>("/categories/").then((d) => setCategories(d || [])).catch(() => {});
  }, []);

  const activeBanner = settings?.promo_banners?.find((b) => b.active) || {
    eyebrow: "DROP 04 · ADDIS ABABA ATELIER",
    title: "The Linen & Structure Edit",
    subtitle: "Small-batch tailoring and heavyweight studio essentials curated by Nesanet.",
    cta_text: "Explore Collection",
    cta_href: "/shop",
  };

  return (
    <div>
      {/* Editorial Hero */}
      <section className="mx-auto max-w-[1400px] px-4 sm:px-8 lg:px-12 pt-8 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-7">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[#a66e3e] font-semibold">
              {activeBanner.eyebrow}
            </p>

            <h1 className="font-serif-display text-5xl sm:text-6xl lg:text-[68px] font-medium tracking-tight leading-[1.02] text-[#141413]">
              {activeBanner.title}
            </h1>

            <p className="text-sm sm:text-base text-[#5d5952] max-w-lg leading-relaxed">
              {settings?.tagline || activeBanner.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                href={activeBanner.cta_href || "/shop"}
                className="inline-flex items-center gap-2.5 bg-[#141413] px-8 py-4 text-[11px] uppercase tracking-[0.22em] font-medium text-[#faf8f4] hover:bg-[#2c2a27] transition-colors"
              >
                {activeBanner.cta_text || "Shop Collection"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/shop?new_arrival=true"
                className="inline-flex items-center gap-2 border border-[#141413] px-8 py-4 text-[11px] uppercase tracking-[0.22em] font-medium text-[#141413] hover:bg-[#141413] hover:text-white transition-colors"
              >
                New Arrivals
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-8 border-t border-[#e5dfd4] text-[11px] uppercase tracking-[0.14em] text-[#6e6a63]">
              <div>
                <p className="text-[#141413] font-semibold">Confirmed</p>
                <p className="mt-0.5 normal-case tracking-normal text-xs">Direct phone verification</p>
              </div>
              <div>
                <p className="text-[#141413] font-semibold">Same-Day</p>
                <p className="mt-0.5 normal-case tracking-normal text-xs">Addis courier dispatch</p>
              </div>
              <div>
                <p className="text-[#141413] font-semibold">Flexible Pay</p>
                <p className="mt-0.5 normal-case tracking-normal text-xs">COD & Bank transfer</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#ede8df]">
              {settings?.influencer_image_url ? (
                <img
                  src={mediaUrl(settings.influencer_image_url)}
                  alt={settings.influencer_name}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.24em] text-[#8a847a]">
                  Nesanet Editorial Lookbook
                </div>
              )}
              <div className="absolute bottom-5 left-5 right-5 bg-[#faf8f4]/92 backdrop-blur-md px-5 py-4 border border-[#e5dfd4] flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#a66e3e] font-semibold">
                    Curated by {settings?.influencer_name || "Nesanet Tadesse"}
                  </p>
                  <p className="font-serif-display text-lg text-[#141413] mt-0.5">
                    {settings?.influencer_handle || "@nesanet.studio"} · Drop 04 Capsule
                  </p>
                </div>
                <Link
                  href="/shop"
                  className="shrink-0 bg-[#141413] px-4 py-2.5 text-[10px] uppercase tracking-[0.2em] text-white"
                >
                  Shop Look
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Strip */}
      {categories.length > 0 && (
        <section className="border-y border-[#e5dfd4] bg-white py-14">
          <div className="mx-auto max-w-[1400px] px-4 sm:px-8 lg:px-12">
            <div className="flex items-end justify-between mb-8">
              <div>
                <p className="text-[10px] uppercase tracking-[0.26em] text-[#a66e3e] font-semibold">Silhouettes</p>
                <h2 className="font-serif-display text-3xl sm:text-4xl font-medium mt-1">Browse by Category</h2>
              </div>
              <Link href="/shop" className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.2em] font-medium border-b border-[#141413] pb-0.5">
                View All <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  className="group border border-[#e5dfd4] bg-[#faf8f4] p-6 hover:border-[#141413] transition-colors"
                >
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#7a746b]">{cat.product_count} Pieces</p>
                  <h3 className="font-serif-display text-2xl font-medium mt-2.5 group-hover:text-[#a66e3e] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="mt-2 text-xs text-[#6e6a63] line-clamp-2 leading-relaxed">{cat.description}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Featured Capsule */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-4 sm:px-8 lg:px-12 py-20">
          <div className="flex items-end justify-between mb-10">
            <div>
              <p className="text-[10px] uppercase tracking-[0.26em] text-[#a66e3e] font-semibold">Curated Capsule</p>
              <h2 className="font-serif-display text-3xl sm:text-4xl font-medium mt-1">Featured Pieces</h2>
            </div>
            <Link href="/shop?featured=true" className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.2em] font-medium border-b border-[#141413] pb-0.5">
              Shop Featured <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
            {featured.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Influencer Story Banner */}
      <section className="mx-auto max-w-[1400px] px-4 sm:px-8 lg:px-12 py-4">
        <div className="bg-[#141413] text-[#faf8f4] p-10 sm:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[#c88d55] font-semibold">
              Creative Direction · {settings?.influencer_handle || "@nesanet.studio"}
            </p>
            <h2 className="font-serif-display text-3xl sm:text-5xl font-medium leading-tight">
              “Every silhouette is cut to move effortlessly from your camera roll to Addis streets.”
            </h2>
            <p className="text-sm text-[#c7c1b8] max-w-2xl leading-relaxed">
              {settings?.influencer_bio}
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
            {settings?.instagram_url && (
              <a
                href={settings.instagram_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-white text-[#141413] px-6 py-3.5 text-[11px] uppercase tracking-[0.2em] font-medium hover:bg-[#e6e0d6] transition-colors"
              >
                <Instagram className="h-4 w-4" /> Follow Instagram
              </a>
            )}
            {settings?.tiktok_url && (
              <a
                href={settings.tiktok_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 border border-[#4a4640] text-white px-6 py-3.5 text-[11px] uppercase tracking-[0.2em] font-medium hover:border-[#c88d55] transition-colors"
              >
                TikTok Lookbooks
              </a>
            )}
          </div>
        </div>
      </section>

      {/* New Arrivals */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-4 sm:px-8 lg:px-12 py-20">
          <div className="flex items-end justify-between mb-10">
            <div>
              <p className="text-[10px] uppercase tracking-[0.26em] text-[#a66e3e] font-semibold">Just Landed</p>
              <h2 className="font-serif-display text-3xl sm:text-4xl font-medium mt-1">New Arrivals</h2>
            </div>
            <Link href="/shop?new_arrival=true" className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.2em] font-medium border-b border-[#141413] pb-0.5">
              View New In <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
            {newArrivals.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Trending & Best Sellers */}
      {(trending.length > 0 || bestSellers.length > 0) && (
        <section className="bg-white border-y border-[#e5dfd4] py-20">
          <div className="mx-auto max-w-[1400px] px-4 sm:px-8 lg:px-12 space-y-16">
            {trending.length > 0 && (
              <div>
                <div className="flex items-end justify-between mb-10">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.26em] text-[#a66e3e] font-semibold">Social Feed Favorites</p>
                    <h2 className="font-serif-display text-3xl sm:text-4xl font-medium mt-1">Trending Now</h2>
                  </div>
                  <Link href="/shop?trending=true" className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.2em] font-medium border-b border-[#141413] pb-0.5">
                    Explore Trending <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
                  {trending.slice(0, 4).map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </div>
            )}

            {bestSellers.length > 0 && (
              <div>
                <div className="flex items-end justify-between mb-10">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.26em] text-[#a66e3e] font-semibold">Most Ordered</p>
                    <h2 className="font-serif-display text-3xl sm:text-4xl font-medium mt-1">Best Sellers</h2>
                  </div>
                  <Link href="/shop?sort=popularity" className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.2em] font-medium border-b border-[#141413] pb-0.5">
                    Shop Best Sellers <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
                  {bestSellers.slice(0, 4).map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Testimonials */}
      {settings?.testimonials && settings.testimonials.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-4 sm:px-8 lg:px-12 pt-20">
          <div className="text-center max-w-xl mx-auto mb-12">
            <p className="text-[10px] uppercase tracking-[0.26em] text-[#a66e3e] font-semibold">Community Notes</p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-medium mt-1">Worn Across Addis</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {settings.testimonials.map((t) => (
              <div key={t.id} className="border border-[#e5dfd4] bg-white p-8 space-y-5">
                <p className="font-serif-display text-xl leading-relaxed text-[#2a2825]">“{t.quote}”</p>
                <div className="pt-4 border-t border-[#f0ebe2] flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#141413]">{t.name}</p>
                    <p className="text-[#6e6a63]">{t.handle}</p>
                  </div>
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#a66e3e] font-medium">{t.area}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
