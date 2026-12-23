"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, Upload } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";

interface VariantRow {
  size: string;
  color: string;
  color_hex: string;
  quantity_on_hand: number;
  low_stock_threshold: number;
}

export default function AdminCreateProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("");
  const [shortDesc, setShortDesc] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [discountPrice, setDiscountPrice] = useState("");
  const [isFeatured, setIsFeatured] = useState(true);
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [isTrending, setIsTrending] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [variants, setVariants] = useState<VariantRow[]>([
    { size: "S", color: "Ivory", color_hex: "#F4EFE6", quantity_on_hand: 10, low_stock_threshold: 3 },
    { size: "M", color: "Ivory", color_hex: "#F4EFE6", quantity_on_hand: 15, low_stock_threshold: 3 },
  ]);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<any[]>("/admin/categories/")
      .then((cats) => {
        setCategories(cats);
        if (cats[0]) setCategory(String(cats[0].id));
      })
      .catch(() => {});
  }, []);

  const addVariantRow = () => {
    setVariants([...variants, { size: "L", color: "Black", color_hex: "#1e1915", quantity_on_hand: 10, low_stock_threshold: 5 }]);
  };

  const updateVariant = (idx: number, key: keyof VariantRow, val: any) => {
    setVariants(variants.map((v, i) => (i === idx ? { ...v, [key]: val } : v)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const created = await apiFetch<any>("/admin/products/", {
        method: "POST",
        body: JSON.stringify({
          name,
          sku,
          category: Number(category),
          short_description: shortDesc,
          description,
          price_etb: price,
          discount_price_etb: discountPrice ? discountPrice : null,
          is_featured: isFeatured,
          is_new_arrival: isNewArrival,
          is_trending: isTrending,
          is_best_seller: isBestSeller,
          is_active: true,
          variants,
        }),
      });

      if (files.length > 0) {
        const fd = new FormData();
        files.forEach((f) => fd.append("images", f));
        fd.append("is_primary", "true");
        await apiFetch(`/admin/products/${created.id}/images/`, {
          method: "POST",
          body: fd,
        });
      }

      router.push("/admin/products");
    } catch (err: any) {
      setError(err.message || "Failed to create product.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell>
      <div className="max-w-4xl space-y-6">
        <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#706256]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Products
        </Link>

        <h1 className="text-2xl font-bold">Add New Clothing Product</h1>
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#706256]">Basic Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Product Name *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Addis Linen Wrap Dress" className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Product SKU *</label>
                <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="NS-DRESS-09" className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select required value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2.5 text-sm">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Price (ETB) *</label>
                <input required type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Discount Price (ETB, Optional)</label>
                <input type="number" step="0.01" value={discountPrice} onChange={(e) => setDiscountPrice(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2.5 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Short Description</label>
                <input value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2.5 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Full Description *</label>
                <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2.5 text-sm" />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-2 text-xs font-medium">
              <label className="flex items-center gap-2"><input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} /> Featured</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={isNewArrival} onChange={(e) => setIsNewArrival(e.target.checked)} /> New Arrival</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={isTrending} onChange={(e) => setIsTrending(e.target.checked)} /> Trending</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={isBestSeller} onChange={(e) => setIsBestSeller(e.target.checked)} /> Best Seller</label>
            </div>
          </div>

          {/* Images */}
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#706256] flex items-center gap-2">
              <Upload className="h-4 w-4 text-[#8d7b67]" /> Product Images (Multiple)
            </h2>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
              className="text-xs"
            />
            {files.length > 0 && <p className="text-xs text-emerald-700">{files.length} image(s) selected for upload.</p>}
          </div>

          {/* Variants & Stock */}
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#706256]">Sizes, Colors & Stock</h2>
              <button type="button" onClick={addVariantRow} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold">
                <Plus className="h-3.5 w-3.5" /> Add Variant
              </button>
            </div>

            <div className="space-y-3">
              {variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center rounded-xl bg-[#faf5ef] p-3 border border-[#dfd3c5]">
                  <div className="sm:col-span-2">
                    <label className="text-[10px] uppercase text-[#706256]">Size</label>
                    <input required value={v.size} onChange={(e) => updateVariant(idx, "size", e.target.value)} className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="text-[10px] uppercase text-[#706256]">Color</label>
                    <input required value={v.color} onChange={(e) => updateVariant(idx, "color", e.target.value)} className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] uppercase text-[#706256]">Hex</label>
                    <input type="color" value={v.color_hex} onChange={(e) => updateVariant(idx, "color_hex", e.target.value)} className="w-full h-8 rounded-lg border bg-white px-1" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] uppercase text-[#706256]">Stock Qty</label>
                    <input required type="number" min={0} value={v.quantity_on_hand} onChange={(e) => updateVariant(idx, "quantity_on_hand", Number(e.target.value))} className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] uppercase text-[#706256]">Low Alert</label>
                    <input required type="number" min={0} value={v.low_stock_threshold} onChange={(e) => updateVariant(idx, "low_stock_threshold", Number(e.target.value))} className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div className="sm:col-span-1 flex justify-end pt-4">
                    <button type="button" onClick={() => setVariants(variants.filter((_, i) => i !== idx))} className="text-red-600 p-1">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#231e19] px-8 py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#2a2825]"
          >
            {busy ? "Saving Product..." : "Publish Product"}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
