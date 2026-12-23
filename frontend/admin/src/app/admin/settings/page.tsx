"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";

export default function AdminSettingsPage() {
  const [form, setForm] = useState<any>(null);
  const [areasJson, setAreasJson] = useState("[]");
  const [bannersJson, setBannersJson] = useState("[]");
  const [saved, setSaved] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch("/admin/store/settings/")
      .then((d) => {
        setForm(d);
        setAreasJson(JSON.stringify(d.supported_delivery_areas || [], null, 2));
        setBannersJson(JSON.stringify(d.promo_banners || [], null, 2));
      })
      .catch((e) => setErr(e.message));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setSaved("");
    try {
      const payload = {
        store_name: form.store_name,
        tagline: form.tagline,
        brand_primary_color: form.brand_primary_color,
        brand_accent_color: form.brand_accent_color,
        influencer_name: form.influencer_name,
        influencer_handle: form.influencer_handle,
        influencer_bio: form.influencer_bio,
        store_description: form.store_description,
        store_phone: form.store_phone,
        whatsapp_number: form.whatsapp_number,
        instagram_url: form.instagram_url,
        tiktok_url: form.tiktok_url,
        telegram_url: form.telegram_url,
        store_address: form.store_address,
        default_delivery_fee_etb: form.default_delivery_fee_etb,
        free_delivery_threshold_etb: form.free_delivery_threshold_etb,
        business_hours: form.business_hours,
        supported_delivery_areas: JSON.parse(areasJson),
        promo_banners: JSON.parse(bannersJson),
      };
      const updated = await apiFetch("/admin/store/settings/", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setForm(updated);
      setSaved("Store settings and brand configuration saved.");
    } catch (e: any) {
      setErr(e.message || "Invalid JSON or settings error.");
    }
  };

  if (!form) return <AdminShell><div className="py-16 text-center text-sm">{err || "Loading settings..."}</div></AdminShell>;

  return (
    <AdminShell>
      <form onSubmit={handleSave} className="max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8d7b67] font-semibold">Super Admin Configuration</p>
            <h1 className="text-2xl font-bold">Store Settings & Brand Identity</h1>
          </div>
          <button type="submit" className="rounded-xl bg-[#231e19] px-6 py-2.5 text-xs font-semibold text-white">
            Save Settings
          </button>
        </div>

        {saved && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">{saved}</div>}
        {err && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900">{err}</div>}

        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#706256]">Brand & Influencer Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div><label className="block font-semibold mb-1">Store Name</label><input value={form.store_name} onChange={(e) => setForm({ ...form, store_name: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div><label className="block font-semibold mb-1">Influencer Name</label><input value={form.influencer_name} onChange={(e) => setForm({ ...form, influencer_name: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div><label className="block font-semibold mb-1">Social Handle</label><input value={form.influencer_handle} onChange={(e) => setForm({ ...form, influencer_handle: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div><label className="block font-semibold mb-1">Business Hours</label><input value={form.business_hours} onChange={(e) => setForm({ ...form, business_hours: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div className="sm:col-span-2"><label className="block font-semibold mb-1">Tagline</label><input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div className="sm:col-span-2"><label className="block font-semibold mb-1">Influencer Bio</label><textarea rows={2} value={form.influencer_bio} onChange={(e) => setForm({ ...form, influencer_bio: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#706256]">Contact, Social & Delivery Fees (ETB)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div><label className="block font-semibold mb-1">Store Phone</label><input value={form.store_phone} onChange={(e) => setForm({ ...form, store_phone: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div><label className="block font-semibold mb-1">WhatsApp</label><input value={form.whatsapp_number} onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div><label className="block font-semibold mb-1">Instagram URL</label><input value={form.instagram_url} onChange={(e) => setForm({ ...form, instagram_url: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div><label className="block font-semibold mb-1">TikTok URL</label><input value={form.tiktok_url} onChange={(e) => setForm({ ...form, tiktok_url: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div><label className="block font-semibold mb-1">Default Delivery Fee (ETB)</label><input type="number" value={form.default_delivery_fee_etb} onChange={(e) => setForm({ ...form, default_delivery_fee_etb: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div><label className="block font-semibold mb-1">Free Delivery Over (ETB)</label><input type="number" value={form.free_delivery_threshold_etb} onChange={(e) => setForm({ ...form, free_delivery_threshold_etb: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
            <div className="sm:col-span-2"><label className="block font-semibold mb-1">Store Address</label><input value={form.store_address} onChange={(e) => setForm({ ...form, store_address: e.target.value })} className="w-full rounded-xl border px-3 py-2" /></div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4 text-xs">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#706256]">Delivery Areas & Homepage Banners (JSON)</h2>
          <div>
            <label className="block font-semibold mb-1">Supported Delivery Areas</label>
            <textarea rows={5} value={areasJson} onChange={(e) => setAreasJson(e.target.value)} className="w-full font-mono rounded-xl border p-3" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Homepage Promo Banners</label>
            <textarea rows={5} value={bannersJson} onChange={(e) => setBannersJson(e.target.value)} className="w-full font-mono rounded-xl border p-3" />
          </div>
        </div>
      </form>
    </AdminShell>
  );
}
