"use client";

import React from "react";
import Link from "next/link";
import { formatETB, mediaUrl } from "@/lib/utils";
import type { Product } from "@/lib/types";

export function ProductCard({ product }: { product: Product }) {
  const hasDiscount =
    product.discount_price_etb !== null && Number(product.discount_price_etb) < Number(product.price_etb);
  const outOfStock = product.total_available_stock <= 0;

  return (
    <Link href={`/products/${product.slug}`} className="group block">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#f2efe8]">
        {product.primary_image ? (
          <img
            src={mediaUrl(product.primary_image)}
            alt={product.name}
            className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-[11px] uppercase tracking-[0.22em] text-[#8a847a]">
            {product.name}
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {product.is_new_arrival && (
            <span className="bg-[#141413] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.22em] text-[#faf8f4]">
              New
            </span>
          )}
          {hasDiscount && (
            <span className="bg-[#a66e3e] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.22em] text-white">
              Sale
            </span>
          )}
          {outOfStock && (
            <span className="bg-white/95 px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.22em] text-[#141413]">
              Sold Out
            </span>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-300 bg-[#141413]/90 backdrop-blur-sm py-2.5 text-center text-[10px] uppercase tracking-[0.24em] text-[#faf8f4]">
          View Piece
        </div>
      </div>

      <div className="pt-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#7a746b]">{product.category_name}</p>
          {product.available_colors.length > 0 && (
            <div className="flex items-center gap-1.5">
              {product.available_colors.slice(0, 4).map((c) => (
                <span
                  key={c.color}
                  title={c.color}
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: c.color_hex }}
                />
              ))}
            </div>
          )}
        </div>

        <h3 className="font-serif-display text-[17px] leading-snug font-medium text-[#141413] group-hover:text-[#a66e3e] transition-colors line-clamp-1">
          {product.name}
        </h3>

        <div className="flex items-center gap-2.5 text-xs tracking-wide">
          <span className="font-medium text-[#141413]">{formatETB(product.effective_price_etb)}</span>
          {hasDiscount && (
            <span className="text-[#8e887e] line-through">{formatETB(product.price_etb)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
