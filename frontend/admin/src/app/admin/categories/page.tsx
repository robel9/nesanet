"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [order, setOrder] = useState(0);

  const load = () => {
    apiFetch<any[]>("/admin/categories/").then(setCategories).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/admin/categories/", {
      method: "POST",
      body: JSON.stringify({ name, description, display_order: order, is_active: true }),
    });
    setName("");
    setDescription("");
    load();
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/admin/categories/${id}/`, { method: "DELETE" }).catch(() => {});
    load();
  };

  return (
    <AdminShell>
      <div className="space-y-6 max-w-4xl">
        <h1 className="text-2xl font-bold">Product Categories</h1>

        <form onSubmit={handleCreate} className="rounded-2xl border border-[#e5e1d8] bg-white p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold mb-1">Category Name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Accessories" className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold mb-1">Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description..." className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-1">
            <label className="block text-xs font-semibold mb-1">Order</label>
            <input type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f4] px-2 py-2 text-sm" />
          </div>
          <button type="submit" className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-[#161514] py-2.5 text-xs font-semibold text-white">
            <Plus className="h-4 w-4" /> Add
          </button>
        </form>

        <div className="rounded-2xl border border-[#e5e1d8] bg-white divide-y divide-[#f2efe8]">
          {categories.map((c) => (
            <div key={c.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm">{c.name} <span className="text-xs text-[#68645c]">({c.product_count} products)</span></p>
                <p className="text-xs text-[#68645c]">{c.description}</p>
              </div>
              <button type="button" onClick={() => handleDelete(c.id)} className="text-xs text-red-700 hover:underline inline-flex items-center gap-1">
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
