"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatETB, mediaUrl } from "@/lib/utils";
import type { Product } from "@/lib/types";

interface Hero3DStageProps {
  heroImage: string | null;
  handle: string;
  featuredProducts: Product[];
}

export function Hero3DStage({ featuredProducts }: Hero3DStageProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const items = featuredProducts.slice(0, 6);
  const count = items.length;

  useEffect(() => {
    if (count <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 4500);
    return () => clearInterval(timer);
  }, [count]);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 9,
      ry: (px - 0.5) * 12,
    });
  };

  if (count === 0) {
    return (
      <div className="aspect-[4/5] w-full rounded-3xl border border-[#dfd3c5] bg-[#f0dec8]/30 animate-pulse" />
    );
  }

  const prevIdx = (activeIndex - 1 + count) % count;
  const nextIdx = (activeIndex + 1) % count;

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      className="relative py-6 select-none"
      style={{ perspective: "1400px" }}
    >
      {/* 3D Volumetric Glow */}
      <div className="pointer-events-none absolute -top-10 left-10 h-72 w-72 rounded-full bg-[#f0dec8] opacity-75 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-10 right-6 h-72 w-72 rounded-full bg-[#8d7b67]/25 blur-3xl" />

      {/* 3D Carousel Stage */}
      <div
        className="relative h-[470px] sm:h-[540px] flex items-center justify-center preserve-3d transition-transform duration-300 ease-out"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {items.map((prod, idx) => {
          const isCenter = idx === activeIndex;
          const isLeft = count > 1 && idx === prevIdx;
          const isRight = count > 2 && idx === nextIdx;

          if (!isCenter && !isLeft && !isRight) return null;

          let transform = "translateX(0%) translateZ(45px) rotateY(0deg) scale(1)";
          let zIndex = 30;
          let opacity = 1;

          if (isLeft) {
            transform = "translateX(-46%) translateZ(-90px) rotateY(24deg) scale(0.84)";
            zIndex = 20;
            opacity = 0.72;
          } else if (isRight) {
            transform = "translateX(46%) translateZ(-90px) rotateY(-24deg) scale(0.84)";
            zIndex = 20;
            opacity = 0.72;
          }

          return (
            <div
              key={prod.id}
              onClick={() => !isCenter && setActiveIndex(idx)}
              className={`absolute w-[74%] sm:w-[66%] max-w-[360px] aspect-[3/4] rounded-3xl overflow-hidden border bg-white transition-all duration-700 ease-out ${
                isCenter
                  ? "border-[#8d7b67]/60 shadow-[0_40px_90px_-20px_rgba(30,25,21,0.35)] cursor-default"
                  : "border-[#dfd3c5] shadow-[0_24px_50px_-15px_rgba(30,25,21,0.2)] cursor-pointer hover:opacity-95"
              }`}
              style={{ transform, zIndex, opacity }}
            >
              {prod.primary_image && (
                <img
                  src={mediaUrl(prod.primary_image)}
                  alt={prod.name}
                  className="h-full w-full object-cover object-top"
                />
              )}

              {isCenter && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1e1915]/90 via-[#1e1915]/45 to-transparent p-5 sm:p-6 flex items-end justify-between gap-3">
                  <div className="min-w-0 text-[#faf5ef]">
                    <p className="text-[9px] uppercase tracking-[0.22em] text-[#f0dec8] font-semibold">
                      {prod.category_name}
                    </p>
                    <p className="font-serif-display text-lg sm:text-xl font-medium truncate mt-0.5">
                      {prod.name}
                    </p>
                    <p className="text-xs font-semibold text-[#f0dec8] mt-0.5">
                      {formatETB(prod.effective_price_etb)}
                    </p>
                  </div>
                  <Link
                    href={`/products/${prod.slug}`}
                    className="shrink-0 rounded-full bg-[#faf5ef] px-4 py-2 text-[10px] uppercase tracking-[0.2em] font-semibold text-[#1e1915] hover:bg-[#f0dec8] transition-colors"
                  >
                    Shop
                  </Link>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 3D Orbit Controls */}
      <div className="mt-4 flex items-center justify-center gap-4 relative z-40">
        <button
          type="button"
          onClick={() => setActiveIndex(prevIdx)}
          className="h-9 w-9 rounded-full border border-[#c8b7a7] bg-white/85 backdrop-blur flex items-center justify-center text-[#1e1915] hover:border-[#8d7b67] hover:bg-[#f0dec8] transition-colors"
          aria-label="Previous product"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          {items.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`h-2 rounded-full transition-all ${
                idx === activeIndex ? "w-7 bg-[#8d7b67]" : "w-2 bg-[#c8b7a7]"
              }`}
              aria-label={`Select ${p.name}`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => setActiveIndex(nextIdx)}
          className="h-9 w-9 rounded-full border border-[#c8b7a7] bg-white/85 backdrop-blur flex items-center justify-center text-[#1e1915] hover:border-[#8d7b67] hover:bg-[#f0dec8] transition-colors"
          aria-label="Next product"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
