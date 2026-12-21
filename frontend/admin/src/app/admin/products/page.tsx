"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Archive, Edit, Plus, Search } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatETB, mediaUrl } from "@/lib/utils";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
    apiFetch<{ results: any[] }>(`/admin/products/${qs}`)
      .then((d) => setProducts(d.results || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [search]);

  const handleArchive = async (id: number) => {
    await apiFetch(`/admin/products/${id}/`, { method: "DELETE" });
    load();
  };

  return (
    <AdminShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Catalog & Inventory</p>
            <h1 className="text-2xl font-bold">Products</h1>
          </div>
          <Link
            href="/admin/products/create"
            className="inline-flex items-center gap-2 rounded-xl bg-[#161514] px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Create Product
          </Link>
        </div>

        <div className="rounded-2xl border border-[#e5e1d8] bg-white p-4">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#68645c]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name or SKU..."
              className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] pl-10 pr-4 py-2 text-sm"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#e5e1d8] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#faf8f4] border-b border-[#e5e1d8] text-[11px] uppercase tracking-wider text-[#68645c]">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Available Stock</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2efe8]">
                {loading ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-[#68645c]">Loading products...</td></tr>
                ) : products.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-[#68645c]">No products found.</td></tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.id} className="hover:bg-[#faf8f4]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-9 rounded-lg bg-[#efece6] overflow-hidden shrink-0">
                            {p.primary_image && <img src={mediaUrl(p.primary_image)} alt={p.name} className="h-full w-full object-cover" />}
                          </div>
                          <div>
                            <p className="font-semibold text-sm">{p.name}</p>
                            <div className="flex gap-1.5 mt-0.5 text-[10px]">
                              {p.is_featured && <span className="text-[#b87d4b] font-semibold">Featured</span>}
                              {p.is_new_arrival && <span className="text-emerald-700 font-semibold">New</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono">{p.sku}</td>
                      <td className="px-4 py-3">{p.category_name}</td>
                      <td className="px-4 py-3 font-semibold">
                        {formatETB(p.effective_price_etb)}
                        {p.discount_price_etb && (
                          <span className="block text-[10px] text-[#8a857c] line-through">{formatETB(p.price_etb)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`font-bold ${p.total_available_stock <= 5 ? "text-amber-700" : "text-[#141413]"}`}>
                          {p.total_available_stock} units
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          p.is_archived ? "bg-neutral-200 text-neutral-700" : p.is_active ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                        }`}>
                          {p.is_archived ? "Archived" : p.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <Link
                          href={`/admin/products/${p.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#d6cfc2] px-2.5 py-1.5 font-semibold hover:border-[#141413]"
                        >
                          <Edit className="h-3 w-3" /> Edit
                        </Link>
                        {!p.is_archived && (
                          <button
                            type="button"
                            onClick={() => handleArchive(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                          >
                            <Archive className="h-3 w-3" /> Archive
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
