"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { FALLBACK_CATEGORIES, FALLBACK_PRODUCTS } from "@/lib/fallbackCatalog";
import type { Category, Product } from "@/lib/types";
import { ProductCard } from "@/components/ProductCard";

function ShopContent() {
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "");
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");

  useEffect(() => {
    apiFetch<Category[]>("/categories/")
      .then((c) => setCategories(c.length ? c : FALLBACK_CATEGORIES))
      .catch(() => setCategories(FALLBACK_CATEGORIES));
  }, []);

  useEffect(() => {
    setLoading(true);
    setError("");
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (category) qs.set("category", category);
    if (sort) qs.set("sort", sort);

    apiFetch<{ results: Product[] }>(`/products/?${qs.toString()}`)
      .then((data) => setProducts(data.results || []))
      .catch(() => {
        let filtered = [...FALLBACK_PRODUCTS];
        if (category) filtered = filtered.filter((p) => p.category_slug === category);
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          filtered = filtered.filter((p) => p.name.toLowerCase().includes(q));
        }
        if (sort === "price_asc") filtered.sort((a, b) => Number(a.effective_price_etb) - Number(b.effective_price_etb));
        if (sort === "price_desc") filtered.sort((a, b) => Number(b.effective_price_etb) - Number(a.effective_price_etb));
        setProducts(filtered);
      })
      .finally(() => setLoading(false));
  }, [search, category, sort]);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#dfd3c5]">
        <h1 className="font-serif-display text-3xl sm:text-4xl font-medium text-[#1e1915]">Collection</h1>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex items-center border-b border-[#c8b7a7]">
            <Search className="h-3.5 w-3.5 text-[#8d7b67]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="bg-transparent pl-2 pr-2 py-1.5 text-xs focus:outline-none w-40 sm:w-48"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="border-b border-[#c8b7a7] bg-transparent py-1.5 text-xs uppercase tracking-wider text-[#1e1915] focus:outline-none cursor-pointer"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Minimal Category Links */}
      <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar text-[11px] uppercase tracking-[0.18em]">
        <button
          type="button"
          onClick={() => setCategory("")}
          className={`pb-1 border-b shrink-0 ${category === "" ? "border-[#1e1915] text-[#1e1915] font-semibold" : "border-transparent text-[#706256]"}`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(category === c.slug ? "" : c.slug)}
            className={`pb-1 border-b shrink-0 ${category === c.slug ? "border-[#1e1915] text-[#1e1915] font-semibold" : "border-transparent text-[#706256]"}`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-8">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="aspect-[3/4] rounded-xl bg-[#f0dec8]/35 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="border border-red-200 bg-red-50 p-8 text-center text-xs text-red-900">{error}</div>
      ) : products.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#706256]">No products found.</div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-8">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-xs">Loading...</div>}>
      <ShopContent />
    </Suspense>
  );
}
