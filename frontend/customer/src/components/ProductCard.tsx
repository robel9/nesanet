"use client";

import React, { useState } from "react";
import Link from "next/link";
import { formatETB, mediaUrl } from "@/lib/utils";
import type { Product } from "@/lib/types";

export function ProductCard({ product }: { product: Product }) {
  const [hovered, setHovered] = useState(false);

  const hasDiscount =
    product.discount_price_etb !== null && Number(product.discount_price_etb) < Number(product.price_etb);
  const outOfStock = product.total_available_stock <= 0;

  const secondaryImage =
    product.images && product.images.length > 1
      ? product.images.find((img) => img.image_url !== product.primary_image)?.image_url
      : null;

  return (
    <Link
      href={`/products/${product.slug}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group block"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-white border border-[#e6dcd0]">
        {product.primary_image ? (
          <>
            <img
              src={mediaUrl(product.primary_image)}
              alt={product.name}
              className={`h-full w-full object-cover object-top transition-all duration-500 ${
                secondaryImage && hovered ? "opacity-0" : "opacity-100 group-hover:scale-[1.03]"
              }`}
            />
            {secondaryImage && (
              <img
                src={mediaUrl(secondaryImage)}
                alt={`${product.name} alternate view`}
                className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-500 ${
                  hovered ? "opacity-100" : "opacity-0"
                }`}
              />
            )}
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[#8d7b67]">{product.name}</div>
        )}

        {outOfStock && (
          <span className="absolute top-3 left-3 bg-[#faf5ef]/95 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-[#1e1915]">
            Sold Out
          </span>
        )}
      </div>

      <div className="pt-3 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-[#1e1915] group-hover:text-[#8d7b67] transition-colors line-clamp-1">
            {product.name}
          </h3>
          {product.available_colors.length > 0 && (
            <div className="flex items-center gap-1 shrink-0">
              {product.available_colors.slice(0, 4).map((c) => (
                <span
                  key={c.color}
                  title={c.color}
                  className="h-2.5 w-2.5 rounded-full border border-[#c8b7a7]"
                  style={{ backgroundColor: c.color_hex }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[#1e1915]">{formatETB(product.effective_price_etb)}</span>
          {hasDiscount && (
            <span className="text-[#a5907d] line-through">{formatETB(product.price_etb)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
