"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Plus, Trash2, Upload } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import { mediaUrl } from "@/lib/utils";

export default function AdminEditProductPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [discountPrice, setDiscountPrice] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(false);

  const [newSize, setNewSize] = useState("M");
  const [newColor, setNewColor] = useState("Black");
  const [newHex, setNewHex] = useState("#1e1915");
  const [newQty, setNewQty] = useState(10);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    apiFetch(`/admin/products/${id}/`).then((p) => {
      setProduct(p);
      setName(p.name);
      setPrice(p.price_etb);
      setDiscountPrice(p.discount_price_etb || "");
      setDescription(p.description || "");
      setIsActive(p.is_active);
      setIsFeatured(p.is_featured);
      setIsNewArrival(p.is_new_arrival);
    });
  }, [id]);

  useEffect(() => {
    load();
    apiFetch<any[]>("/admin/categories/").then(setCategories).catch(() => {});
  }, [load]);

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/admin/products/${id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          price_etb: price,
          discount_price_etb: discountPrice || null,
          description,
          is_active: isActive,
          is_featured: isFeatured,
          is_new_arrival: isNewArrival,
        }),
      });
      setMsg("Product details saved.");
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;
    const fd = new FormData();
    fileList.forEach((f) => fd.append("images", f));
    await apiFetch(`/admin/products/${id}/images/`, { method: "POST", body: fd });
    load();
  };

  const handleDeleteImage = async (imgId: number) => {
    await apiFetch(`/admin/products/${id}/images/${imgId}/`, { method: "DELETE" });
    load();
  };

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/admin/products/${id}/variants/`, {
      method: "POST",
      body: JSON.stringify({ size: newSize, color: newColor, color_hex: newHex, quantity_on_hand: newQty }),
    });
    load();
  };

  const handleUpdateStock = async (variantId: number, qty: number) => {
    await apiFetch(`/admin/products/${id}/variants/${variantId}/`, {
      method: "PATCH",
      body: JSON.stringify({ quantity_on_hand: qty }),
    });
    load();
  };

  if (!product) return <AdminShell><div className="py-16 text-center text-sm">Loading product...</div></AdminShell>;

  return (
    <AdminShell>
      <div className="max-w-4xl space-y-6">
        <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#706256]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Products
        </Link>

        <h1 className="text-2xl font-bold">Edit: {product.name}</h1>
        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">{msg}</div>}
        {err && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900">{err}</div>}

        <form onSubmit={handleSaveProduct} className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Product Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Price (ETB)</label>
              <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Discount Price (ETB)</label>
              <input type="number" step="0.01" value={discountPrice} onChange={(e) => setDiscountPrice(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Description</label>
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-[#c8b7a7] bg-[#faf5ef] px-3.5 py-2 text-sm" />
            </div>
          </div>
          <div className="flex flex-wrap gap-5 text-xs font-medium">
            <label className="flex items-center gap-2"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Active</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} /> Featured</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={isNewArrival} onChange={(e) => setIsNewArrival(e.target.checked)} /> New Arrival</label>
          </div>
          <button type="submit" className="rounded-xl bg-[#231e19] px-6 py-2.5 text-xs font-semibold text-white">Save Changes</button>
        </form>

        {/* Images */}
        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#706256]">Product Images</h2>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#231e19] px-3 py-1.5 text-xs font-semibold cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Upload Images
              <input type="file" multiple accept="image/*" onChange={handleUploadImages} className="hidden" />
            </label>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {product.images?.map((img: any) => (
              <div key={img.id} className="relative aspect-[3/4] rounded-xl overflow-hidden border">
                <img src={mediaUrl(img.image_url)} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => handleDeleteImage(img.id)}
                  className="absolute top-1.5 right-1.5 rounded-full bg-white/90 p-1 text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Variants */}
        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#706256]">Inventory by Size & Color</h2>
          <div className="space-y-2">
            {product.variants?.map((v: any) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#faf5ef] border border-[#dfd3c5] px-4 py-2.5 text-xs">
                <div className="flex items-center gap-3">
                  <span className="h-4 w-4 rounded-full border" style={{ backgroundColor: v.color_hex }} />
                  <strong>{v.size} / {v.color}</strong>
                  <span className="font-mono text-[#706256]">{v.variant_sku}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span>Reserved: {v.reserved_quantity} · Avail: <strong>{v.available_quantity}</strong></span>
                  <input
                    type="number"
                    defaultValue={v.quantity_on_hand}
                    onBlur={(e) => handleUpdateStock(v.id, Number(e.target.value))}
                    className="w-20 rounded-lg border bg-white px-2 py-1 text-xs"
                    title="On-hand quantity (blur to save)"
                  />
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddVariant} className="pt-3 border-t border-[#f0ebe2] flex flex-wrap gap-2 items-end">
            <div><label className="block text-[10px] uppercase">Size</label><input required value={newSize} onChange={(e) => setNewSize(e.target.value)} className="w-20 rounded-lg border px-2.5 py-1.5 text-xs" /></div>
            <div><label className="block text-[10px] uppercase">Color</label><input required value={newColor} onChange={(e) => setNewColor(e.target.value)} className="w-32 rounded-lg border px-2.5 py-1.5 text-xs" /></div>
            <div><label className="block text-[10px] uppercase">Hex</label><input type="color" value={newHex} onChange={(e) => setNewHex(e.target.value)} className="w-12 h-8 rounded-lg border" /></div>
            <div><label className="block text-[10px] uppercase">Qty</label><input required type="number" min={0} value={newQty} onChange={(e) => setNewQty(Number(e.target.value))} className="w-20 rounded-lg border px-2.5 py-1.5 text-xs" /></div>
            <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-[#231e19] px-4 py-2 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" /> Add Variant
            </button>
          </form>
        </div>
      </div>
    </AdminShell>
  );
}
