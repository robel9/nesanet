"use client";

import React, { useEffect, useRef } from "react";

interface Luxury3DCanvasProps {
  variant?: "light" | "dark";
}

export function Luxury3DCanvas({ variant = "light" }: Luxury3DCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth * Math.min(window.devicePixelRatio || 1, 2);
      canvas.height = parent.clientHeight * Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(Math.min(window.devicePixelRatio || 1, 2), 0, 0, Math.min(window.devicePixelRatio || 1, 2), 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const onMove = (e: MouseEvent) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 0.8;
      targetY = (e.clientY / window.innerHeight - 0.5) * 0.8;
    };
    window.addEventListener("mousemove", onMove);

    // Build 3D points on twin sculpted torus/orbital rings + floating nodes
    const particles: { x: number; y: number; z: number; r: number; speed: number; phase: number }[] = [];
    for (let i = 0; i < 65; i++) {
      const theta = (i / 65) * Math.PI * 2;
      const radius = 150 + (i % 3) * 45;
      particles.push({
        x: Math.cos(theta) * radius,
        y: Math.sin(theta * 2) * 55,
        z: Math.sin(theta) * radius,
        r: 1.8 + (i % 4) * 0.9,
        speed: 0.002 + (i % 5) * 0.0006,
        phase: theta,
      });
    }

    let t = 0;
    const render = () => {
      t += 0.008;
      mouseX += (targetX - mouseX) * 0.06;
      mouseY += (targetY - mouseY) * 0.06;

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.72;
      const cy = h * 0.5;
      const focal = 520;

      const rx = 0.35 + mouseY * 0.6 + Math.sin(t * 0.5) * 0.08;
      const ry = t * 0.45 + mouseX * 0.9;

      const project = (x: number, y: number, z: number) => {
        // Rotate Y
        const x1 = x * Math.cos(ry) - z * Math.sin(ry);
        const z1 = x * Math.sin(ry) + z * Math.cos(ry);
        // Rotate X
        const y2 = y * Math.cos(rx) - z1 * Math.sin(rx);
        const z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
        const scale = focal / (focal + z2 + 220);
        return { sx: cx + x1 * scale, sy: cy + y2 * scale, scale, z: z2 };
      };

      // Draw 3D orbital sculpted wireframe rings
      const ringColor = variant === "dark" ? "rgba(240, 222, 200, 0.22)" : "rgba(141, 123, 103, 0.20)";
      const ringAlt = variant === "dark" ? "rgba(165, 144, 125, 0.16)" : "rgba(165, 144, 125, 0.16)";
      const nodeColor = variant === "dark" ? "rgba(240, 222, 200, 0.65)" : "rgba(141, 123, 103, 0.5)";

      [195, 255].forEach((R, ringIdx) => {
        ctx.beginPath();
        ctx.strokeStyle = ringIdx === 0 ? ringColor : ringAlt;
        ctx.lineWidth = ringIdx === 0 ? 1.4 : 1;
        for (let a = 0; a <= 72; a++) {
          const ang = (a / 72) * Math.PI * 2;
          const tiltZ = ringIdx === 0 ? Math.sin(ang * 2 + t) * 35 : Math.cos(ang * 2 - t) * 45;
          const px = Math.cos(ang) * R;
          const py = (ringIdx === 0 ? Math.sin(ang) * R * 0.48 : Math.sin(ang + 0.8) * R * 0.65);
          const p = project(px, py, tiltZ);
          if (a === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        }
        ctx.closePath();
        ctx.stroke();
      });

      // Draw 3D depth particles
      for (const pt of particles) {
        const ang = pt.phase + t * (pt.speed * 180);
        const rad = Math.hypot(pt.x, pt.z);
        const p = project(Math.cos(ang) * rad, pt.y + Math.sin(t + pt.phase) * 14, Math.sin(ang) * rad);
        if (p.scale > 0.2) {
          ctx.beginPath();
          ctx.fillStyle = nodeColor;
          ctx.arc(p.sx, p.sy, pt.r * p.scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      animId = requestAnimationFrame(render);
    };
    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
    };
  }, [variant]);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />;
}
