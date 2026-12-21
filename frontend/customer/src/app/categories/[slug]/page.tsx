"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Category, Product } from "@/lib/types";
import { ProductCard } from "@/components/ProductCard";

export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const [category, setCategory] = useState<Category | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiFetch<Category>(`/categories/${slug}/`),
      apiFetch<{ results: Product[] }>(`/products/?category=${slug}`),
    ])
      .then(([catData, prodData]) => {
        setCategory(catData);
        setProducts(prodData.results || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <Link href="/shop" className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#6e6a63] hover:text-[#141413]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Shop
      </Link>

      <div className="mt-6 pb-8 border-b border-[#e6e0d6]">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Collection</p>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold mt-1">
          {category?.name || slug}
        </h1>
        {category?.description && <p className="mt-2 text-sm text-[#6e6a63] max-w-2xl">{category.description}</p>}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-8">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="aspect-[3/4] rounded-xl bg-[#e9e3d9] animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#6e6a63]">No products currently available in this category.</div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 pt-8">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
