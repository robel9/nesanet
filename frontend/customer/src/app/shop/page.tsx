"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Search, SlidersHorizontal, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Category, Product } from "@/lib/types";
import { ProductCard } from "@/components/ProductCard";

function ShopContent() {
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "");
  const [size, setSize] = useState(searchParams.get("size") || "");
  const [color, setColor] = useState(searchParams.get("color") || "");
  const [minPrice, setMinPrice] = useState(searchParams.get("min_price") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("max_price") || "");
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [featured, setFeatured] = useState(searchParams.get("featured") === "true");
  const [newArrival, setNewArrival] = useState(searchParams.get("new_arrival") === "true");
  const [trending, setTrending] = useState(searchParams.get("trending") === "true");

  useEffect(() => {
    apiFetch<Category[]>("/categories/").then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError("");
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (category) qs.set("category", category);
    if (size) qs.set("size", size);
    if (color) qs.set("color", color);
    if (minPrice) qs.set("min_price", minPrice);
    if (maxPrice) qs.set("max_price", maxPrice);
    if (sort) qs.set("sort", sort);
    if (featured) qs.set("featured", "true");
    if (newArrival) qs.set("new_arrival", "true");
    if (trending) qs.set("trending", "true");

    apiFetch<{ results: Product[] }>(`/products/?${qs.toString()}`)
      .then((data) => setProducts(data.results || []))
      .catch((err) => {
        setProducts([]);
        setError(err.message || "Could not load products from server.");
      })
      .finally(() => setLoading(false));
  }, [search, category, size, color, minPrice, maxPrice, sort, featured, newArrival, trending]);

  const clearFilters = () => {
    setSearch("");
    setCategory("");
    setSize("");
    setColor("");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
    setFeatured(false);
    setNewArrival(false);
    setTrending(false);
  };

  const activeFilterCount =
    (size ? 1 : 0) +
    (color ? 1 : 0) +
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (featured ? 1 : 0) +
    (newArrival ? 1 : 0) +
    (trending ? 1 : 0);

  return (
    <div className="mx-auto max-w-[1400px] px-4 sm:px-8 lg:px-12 py-12">
      {/* Luxury Editorial Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#e5dfd4]">
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.28em] text-[#a66e3e] font-semibold">
            Nesanet Atelier · Ready-to-Wear
          </p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-medium tracking-tight text-[#141413]">
            The Collection
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="relative flex items-center border-b border-[#cfc7b8] focus-within:border-[#141413] transition-colors">
            <Search className="h-3.5 w-3.5 text-[#7a746b]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pieces..."
              className="bg-transparent pl-2.5 pr-3 py-2 text-xs tracking-wide text-[#141413] placeholder:text-[#8e887e] focus:outline-none w-44 sm:w-56"
            />
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 border border-[#141413] px-4 py-2 text-[11px] uppercase tracking-[0.18em] font-medium text-[#141413] hover:bg-[#141413] hover:text-white transition-colors"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Refine {activeFilterCount > 0 && `(${activeFilterCount})`}
          </button>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="border-b border-[#cfc7b8] bg-transparent py-2 pr-2 text-[11px] uppercase tracking-[0.16em] font-medium text-[#141413] focus:outline-none focus:border-[#141413] cursor-pointer"
          >
            <option value="newest">Sort · Newest</option>
            <option value="popularity">Sort · Popularity</option>
            <option value="price_asc">Price · Low to High</option>
            <option value="price_desc">Price · High to Low</option>
          </select>
        </div>
      </div>

      {/* Horizontal Category Strip */}
      <div className="flex items-center justify-between gap-4 py-5 border-b border-[#eee9df] overflow-x-auto">
        <div className="flex items-center gap-6 shrink-0">
          <button
            type="button"
            onClick={() => setCategory("")}
            className={`text-[11px] uppercase tracking-[0.18em] pb-1 border-b transition-colors ${
              category === ""
                ? "border-[#141413] text-[#141413] font-semibold"
                : "border-transparent text-[#7a746b] hover:text-[#141413]"
            }`}
          >
            All Pieces
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(category === c.slug ? "" : c.slug)}
              className={`text-[11px] uppercase tracking-[0.18em] pb-1 border-b transition-colors ${
                category === c.slug
                  ? "border-[#141413] text-[#141413] font-semibold"
                  : "border-transparent text-[#7a746b] hover:text-[#141413]"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <span className="text-[11px] uppercase tracking-[0.16em] text-[#8e887e] shrink-0">
          {products.length} {products.length === 1 ? "Piece" : "Pieces"}
        </span>
      </div>

      {/* Active Refinement Chips (Only visible when active) */}
      {(activeFilterCount > 0 || category || search) && (
        <div className="flex flex-wrap items-center gap-2 pt-5">
          {size && (
            <button
              type="button"
              onClick={() => setSize("")}
              className="inline-flex items-center gap-1.5 bg-[#141413] text-white px-3 py-1 text-[10px] uppercase tracking-[0.16em]"
            >
              Size: {size} <X className="h-3 w-3" />
            </button>
          )}
          {color && (
            <button
              type="button"
              onClick={() => setColor("")}
              className="inline-flex items-center gap-1.5 bg-[#141413] text-white px-3 py-1 text-[10px] uppercase tracking-[0.16em]"
            >
              Color: {color} <X className="h-3 w-3" />
            </button>
          )}
          {(minPrice || maxPrice) && (
            <button
              type="button"
              onClick={() => {
                setMinPrice("");
                setMaxPrice("");
              }}
              className="inline-flex items-center gap-1.5 bg-[#141413] text-white px-3 py-1 text-[10px] uppercase tracking-[0.16em]"
            >
              {minPrice || "0"} – {maxPrice || "∞"} ETB <X className="h-3 w-3" />
            </button>
          )}
          {featured && (
            <button
              type="button"
              onClick={() => setFeatured(false)}
              className="inline-flex items-center gap-1.5 bg-[#141413] text-white px-3 py-1 text-[10px] uppercase tracking-[0.16em]"
            >
              Featured <X className="h-3 w-3" />
            </button>
          )}
          {newArrival && (
            <button
              type="button"
              onClick={() => setNewArrival(false)}
              className="inline-flex items-center gap-1.5 bg-[#141413] text-white px-3 py-1 text-[10px] uppercase tracking-[0.16em]"
            >
              New Arrivals <X className="h-3 w-3" />
            </button>
          )}
          {trending && (
            <button
              type="button"
              onClick={() => setTrending(false)}
              className="inline-flex items-center gap-1.5 bg-[#141413] text-white px-3 py-1 text-[10px] uppercase tracking-[0.16em]"
            >
              Trending <X className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={clearFilters}
            className="text-[10px] uppercase tracking-[0.18em] text-[#a66e3e] underline underline-offset-4 ml-2"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Full-Width Luxury 4-Column Product Grid */}
      <div className="pt-10">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-12">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="space-y-3">
                <div className="aspect-[3/4] bg-[#ece7de] animate-pulse" />
                <div className="h-3 w-2/3 bg-[#ece7de] animate-pulse" />
                <div className="h-3 w-1/3 bg-[#ece7de] animate-pulse" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="border border-red-200 bg-red-50 p-12 text-center space-y-3">
            <p className="font-serif-display text-2xl text-red-900">Unable to load collection</p>
            <p className="text-xs text-red-800">{error}</p>
          </div>
        ) : products.length === 0 ? (
          <div className="border border-[#e5dfd4] bg-white p-16 text-center space-y-4">
            <p className="font-serif-display text-3xl text-[#141413]">No matching silhouettes</p>
            <p className="text-xs tracking-wide text-[#6e6a63]">Refine your selection or explore the complete Nesanet capsule.</p>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-2 bg-[#141413] px-7 py-3 text-[11px] uppercase tracking-[0.2em] text-white"
            >
              View All Pieces <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-12">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>

      {/* Luxury Slide-Over Refinement Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/35 backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
          <div className="relative z-10 w-full max-w-sm bg-[#faf8f4] h-full border-l border-[#e5dfd4] p-7 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-8">
              <div className="flex items-center justify-between pb-4 border-b border-[#e5dfd4]">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.24em] text-[#a66e3e] font-semibold">Refine Selection</p>
                  <h2 className="font-serif-display text-2xl mt-0.5">Filters</h2>
                </div>
                <button type="button" onClick={() => setDrawerOpen(false)} className="p-2 text-[#141413]">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3">
                <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6e6a63]">Size</label>
                <div className="grid grid-cols-5 gap-2">
                  {["XS", "S", "M", "L", "XL"].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSize(size === s ? "" : s)}
                      className={`border py-2.5 text-xs tracking-wider transition-colors ${
                        size === s
                          ? "border-[#141413] bg-[#141413] text-white font-semibold"
                          : "border-[#d6cfc2] bg-white text-[#141413] hover:border-[#141413]"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6e6a63]">Color Shade</label>
                <input
                  type="text"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="Ivory, Camel, Obsidian..."
                  className="w-full border border-[#d6cfc2] bg-white px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6e6a63]">Price Range (ETB)</label>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    placeholder="Min ETB"
                    className="border border-[#d6cfc2] bg-white px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#141413]"
                  />
                  <input
                    type="number"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="Max ETB"
                    className="border border-[#d6cfc2] bg-white px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#e5dfd4] text-xs">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6e6a63]">Curated Edits</p>
                <label className="flex items-center justify-between py-1 cursor-pointer">
                  <span>Featured Capsule</span>
                  <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="accent-[#141413]" />
                </label>
                <label className="flex items-center justify-between py-1 cursor-pointer">
                  <span>New Arrivals</span>
                  <input type="checkbox" checked={newArrival} onChange={(e) => setNewArrival(e.target.checked)} className="accent-[#141413]" />
                </label>
                <label className="flex items-center justify-between py-1 cursor-pointer">
                  <span>Trending on Social</span>
                  <input type="checkbox" checked={trending} onChange={(e) => setTrending(e.target.checked)} className="accent-[#141413]" />
                </label>
              </div>
            </div>

            <div className="pt-6 border-t border-[#e5dfd4] grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={clearFilters}
                className="border border-[#141413] py-3 text-[11px] uppercase tracking-[0.18em] font-medium"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="bg-[#141413] text-white py-3 text-[11px] uppercase tracking-[0.18em] font-medium"
              >
                Show ({products.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-xs uppercase tracking-widest">Loading collection...</div>}>
      <ShopContent />
    </Suspense>
  );
}
