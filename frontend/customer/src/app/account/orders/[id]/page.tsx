"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";
import type { Order } from "@/lib/types";

export default function CustomerOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<Order>(`/account/orders/${id}/`, { auth: true })
      .then(setOrder)
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="p-16 text-center text-sm">Loading order details...</div>;
  if (!order) return <div className="p-16 text-center text-sm">Order not found.</div>;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link href="/account/orders" className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#706256] hover:text-[#1e1915]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Orders
      </Link>

      <div className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#f0ebe2] pb-4">
          <div>
            <p className="text-xs text-[#706256]">Order Number</p>
            <h1 className="font-mono text-2xl font-semibold">{order.order_number}</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-[#1e1915] px-4 py-1.5 text-xs font-semibold text-white">
              {order.status_display}
            </span>
            <Link
              href={`/track-order?order_number=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(order.customer_phone)}`}
              className="rounded-full border border-[#1e1915] px-4 py-1.5 text-xs font-semibold"
            >
              Live Timeline
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#706256]">Delivery To</p>
            <p className="font-medium mt-1">{order.customer_name} · {order.customer_phone}</p>
            <p className="text-[#5d5952]">{order.specific_address}, {order.sub_city}, {order.city}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#706256]">Payment</p>
            <p className="font-medium mt-1 uppercase">{order.payment_method.replace("_", " ")}</p>
            <p className="text-[#5d5952]">Status: {order.payment_status.replace("_", " ")}</p>
          </div>
        </div>

        <div className="border-t border-[#f0ebe2] pt-4 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#706256]">Items</h2>
          {order.items?.map((item) => (
            <div key={item.id} className="flex justify-between text-sm">
              <span>{item.quantity}x {item.product_name} ({item.size}, {item.color})</span>
              <span className="font-semibold">{formatETB(item.subtotal_etb)}</span>
            </div>
          ))}
          <div className="border-t border-[#dfd3c5] pt-3 flex justify-between font-semibold">
            <span>Total</span>
            <span>{formatETB(order.total_etb)}</span>
          </div>
        </div>

        <div className="border-t border-[#f0ebe2] pt-4 space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#706256]">Status History</h2>
          {order.status_history?.map((h) => (
            <div key={h.id} className="flex items-start justify-between text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#8d7b67]" />
                <span className="font-medium capitalize">{h.to_status.replace(/_/g, " ")}</span>
                {h.note && <span className="text-[#706256]">— {h.note}</span>}
              </div>
              <span className="text-[#8e887e] inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> {new Date(h.created_at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
