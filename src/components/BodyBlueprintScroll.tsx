"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Move3d, X } from "lucide-react";
import { CATEGORY_LABELS, formatNumberFa, formatToman } from "@/lib/format";
import type { Part, PartCategory } from "@/lib/types";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface HologramZone {
  category: PartCategory;
  label: string;
  anchor: Vec3;
  labelOffset: { dx: number; dy: number };
}

const HOLOGRAM_ZONES: HologramZone[] = [
  {
    category: "headlight",
    label: "چراغ جلو LED",
    anchor: { x: -2.02, y: 0.68, z: 0.72 },
    labelOffset: { dx: -96, dy: -46 },
  },
  {
    category: "bumper",
    label: "سپر جلو",
    anchor: { x: -2.26, y: 0.42, z: 0.0 },
    labelOffset: { dx: -82, dy: 28 },
  },
  {
    category: "hood",
    label: "کاپوت",
    anchor: { x: -1.42, y: 0.92, z: 0.0 },
    labelOffset: { dx: -30, dy: -66 },
  },
  {
    category: "mirror",
    label: "آینه بغل راهنمادار",
    anchor: { x: -0.68, y: 1.03, z: 0.98 },
    labelOffset: { dx: 84, dy: -74 },
  },
  {
    category: "fender",
    label: "گلگیر جلو",
    anchor: { x: -1.28, y: 0.64, z: 0.92 },
    labelOffset: { dx: -16, dy: 62 },
  },
  {
    category: "door",
    label: "درب‌های جانبی",
    anchor: { x: 0.12, y: 0.76, z: 0.92 },
    labelOffset: { dx: 52, dy: 60 },
  },
  {
    category: "taillight",
    label: "چراغ عقب و سپر",
    anchor: { x: 2.12, y: 0.78, z: 0.62 },
    labelOffset: { dx: 66, dy: -46 },
  },
];

interface QuadFace {
  pts: Vec3[];
  zone?: PartCategory;
  alpha?: number;
}

function buildSedanMesh(): {
  faces: QuadFace[];
  edges: Array<{ a: Vec3; b: Vec3; zone?: PartCategory; strong?: boolean }>;
  wheels: Array<{ cx: number; cy: number; cz: number; r: number }>;
} {
  // Loft stations from nose (-2.26) to tail (2.18): [x, bottomY, beltY, roofY, halfWidthLower, halfWidthRoof]
  const stations: Array<[number, number, number, number, number, number]> = [
    [-2.26, 0.28, 0.6, 0.62, 0.72, 0.62],
    [-2.0, 0.24, 0.74, 0.76, 0.86, 0.76],
    [-1.42, 0.22, 0.88, 0.92, 0.92, 0.82],
    [-0.78, 0.22, 0.96, 1.0, 0.93, 0.84],
    [-0.18, 0.22, 0.98, 1.44, 0.93, 0.72],
    [0.62, 0.22, 0.99, 1.45, 0.93, 0.72],
    [1.36, 0.24, 0.99, 1.04, 0.92, 0.82],
    [1.96, 0.28, 0.94, 0.97, 0.88, 0.78],
    [2.18, 0.34, 0.84, 0.87, 0.76, 0.66],
  ];

  const faces: QuadFace[] = [];
  const edges: Array<{ a: Vec3; b: Vec3; zone?: PartCategory; strong?: boolean }> = [];

  for (let i = 0; i < stations.length - 1; i++) {
    const s0 = stations[i];
    const s1 = stations[i + 1];
    const isFrontBumper = i === 0;
    const isHood = i === 1 || i === 2;
    const isWindshield = i === 3;
    const isCabin = i === 4;
    const isRearGlass = i === 5;
    const isTrunk = i === 6;
    const isRearBumper = i === 7;

    const topZone: PartCategory | undefined = isFrontBumper
      ? "bumper"
      : isHood
      ? "hood"
      : isTrunk
      ? "taillight"
      : isRearBumper
      ? "bumper"
      : undefined;

    const sideZone: PartCategory | undefined = isFrontBumper
      ? "bumper"
      : i === 1 || i === 2
      ? "fender"
      : i === 3 || i === 4
      ? "door"
      : isRearBumper
      ? "taillight"
      : undefined;

    for (const side of [-1, 1]) {
      const bl0: Vec3 = { x: s0[0], y: s0[1], z: side * s0[4] };
      const bl1: Vec3 = { x: s1[0], y: s1[1], z: side * s1[4] };
      const bm0: Vec3 = { x: s0[0], y: s0[2], z: side * s0[4] };
      const bm1: Vec3 = { x: s1[0], y: s1[2], z: side * s1[4] };
      const tr0: Vec3 = { x: s0[0], y: s0[3], z: side * s0[5] };
      const tr1: Vec3 = { x: s1[0], y: s1[3], z: side * s1[5] };

      // Lower body side panel
      faces.push({ pts: [bl0, bl1, bm1, bm0], zone: sideZone, alpha: 0.11 });
      edges.push(
        { a: bl0, b: bl1, zone: sideZone, strong: true },
        { a: bm0, b: bm1, zone: sideZone, strong: true },
        { a: bl0, b: bm0, zone: sideZone }
      );

      // Greenhouse / shoulder panel
      if (isWindshield || isCabin || isRearGlass) {
        faces.push({ pts: [bm0, bm1, tr1, tr0], alpha: 0.18 });
        edges.push(
          { a: tr0, b: tr1, strong: true },
          { a: bm0, b: tr0 }
        );
      } else {
        edges.push({ a: bm0, b: tr0, zone: topZone });
      }
    }

    // Center top deck (hood / windshield / roof / rear glass / trunk)
    const tl0: Vec3 = { x: s0[0], y: s0[3], z: -s0[5] };
    const tl1: Vec3 = { x: s1[0], y: s1[3], z: -s1[5] };
    const tr0: Vec3 = { x: s0[0], y: s0[3], z: s0[5] };
    const tr1: Vec3 = { x: s1[0], y: s1[3], z: s1[5] };
    faces.push({
      pts: [tl0, tl1, tr1, tr0],
      zone: topZone,
      alpha: isWindshield || isRearGlass ? 0.22 : 0.14,
    });
    edges.push({ a: tl0, b: tr0, zone: topZone, strong: true });
    if (i === stations.length - 2) {
      edges.push({ a: tl1, b: tr1, zone: topZone, strong: true });
    }
    // Center longitudinal spine rib
    edges.push({
      a: { x: s0[0], y: s0[3] + 0.015, z: 0 },
      b: { x: s1[0], y: s1[3] + 0.015, z: 0 },
      zone: topZone,
    });
  }

  // Front grille & LED headlight bars
  edges.push(
    { a: { x: -2.27, y: 0.44, z: -0.45 }, b: { x: -2.27, y: 0.44, z: 0.45 }, zone: "bumper", strong: true },
    { a: { x: -2.27, y: 0.56, z: -0.42 }, b: { x: -2.27, y: 0.56, z: 0.42 }, zone: "bumper", strong: true },
    { a: { x: -2.02, y: 0.68, z: 0.5 }, b: { x: -1.86, y: 0.74, z: 0.85 }, zone: "headlight", strong: true },
    { a: { x: -2.02, y: 0.68, z: -0.5 }, b: { x: -1.86, y: 0.74, z: -0.85 }, zone: "headlight", strong: true }
  );

  // Side mirrors
  for (const side of [-1, 1]) {
    const base: Vec3 = { x: -0.66, y: 0.99, z: side * 0.88 };
    const tip: Vec3 = { x: -0.62, y: 1.04, z: side * 1.08 };
    edges.push({ a: base, b: tip, zone: "mirror", strong: true });
  }

  const wheels = [
    { cx: -1.32, cy: 0.34, cz: 0.88, r: 0.34 },
    { cx: -1.32, cy: 0.34, cz: -0.88, r: 0.34 },
    { cx: 1.28, cy: 0.34, cz: 0.88, r: 0.34 },
    { cx: 1.28, cy: 0.34, cz: -0.88, r: 0.34 },
  ];

  return { faces, edges, wheels };
}

const SEDAN_MESH = buildSedanMesh();

interface BodyBlueprintScrollProps {
  parts: Part[];
  onFilterCategory: (category: PartCategory) => void;
}

export function BodyBlueprintScroll({
  parts,
  onFilterCategory,
}: BodyBlueprintScrollProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [activeCategory, setActiveCategory] = useState<PartCategory | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<PartCategory | null>(null);
  const [projectedPins, setProjectedPins] = useState<
    Array<{
      category: PartCategory;
      label: string;
      x: number;
      y: number;
      lx: number;
      ly: number;
    }>
  >([]);

  const yawRef = useRef(-0.62);
  const pitchRef = useRef(0.24);
  const dragRef = useRef<{ active: boolean; x: number; y: number; yaw: number; pitch: number }>({
    active: false,
    x: 0,
    y: 0,
    yaw: -0.62,
    pitch: 0.24,
  });

  const highlightCategory = hoveredCategory ?? activeCategory;

  const projectPoint = useCallback((p: Vec3, w: number, h: number, yaw: number, pitch: number) => {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    const x1 = p.x * cy - p.z * sy;
    const z1 = p.x * sy + p.z * cy;
    const y1 = p.y - 0.62;

    const y2 = y1 * cp - z1 * sp;
    const z2 = y1 * sp + z1 * cp + 6.4;

    const fov = Math.min(w, h * 1.45) * 1.38;
    const scale = fov / z2;
    return {
      x: w * 0.5 + x1 * scale,
      y: h * 0.55 - y2 * scale,
      depth: z2,
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let lastPinSync = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.round(rect.width));
      const h = Math.max(220, Math.round(rect.height));

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const t = (now - startTime) * 0.001;
      const idleYaw = !reducedMotion && !dragRef.current.active ? Math.sin(t * 0.42) * 0.07 : 0;
      const yaw = yawRef.current + idleYaw;
      const pitch = pitchRef.current;

      // Ambient cyan glow under the car
      const floorCenter = projectPoint({ x: 0, y: 0, z: 0 }, w, h, yaw, pitch);
      const floorGlow = ctx.createRadialGradient(
        floorCenter.x,
        floorCenter.y,
        12,
        floorCenter.x,
        floorCenter.y,
        w * 0.42
      );
      floorGlow.addColorStop(0, "rgba(14, 165, 233, 0.24)");
      floorGlow.addColorStop(0.55, "rgba(56, 189, 248, 0.08)");
      floorGlow.addColorStop(1, "rgba(248, 251, 255, 0)");
      ctx.fillStyle = floorGlow;
      ctx.beginPath();
      ctx.ellipse(floorCenter.x, floorCenter.y, w * 0.44, h * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Blueprint perspective floor grid
      ctx.lineWidth = 1;
      for (let gx = -4; gx <= 4; gx += 0.65) {
        const a = projectPoint({ x: gx, y: 0, z: -2.8 }, w, h, yaw, pitch);
        const b = projectPoint({ x: gx, y: 0, z: 2.8 }, w, h, yaw, pitch);
        const fade = Math.max(0.05, 0.24 - Math.abs(gx) * 0.04);
        ctx.strokeStyle = `rgba(14, 165, 233, ${fade.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (let gz = -2.6; gz <= 2.6; gz += 0.65) {
        const a = projectPoint({ x: -4.2, y: 0, z: gz }, w, h, yaw, pitch);
        const b = projectPoint({ x: 4.2, y: 0, z: gz }, w, h, yaw, pitch);
        const fade = Math.max(0.05, 0.22 - Math.abs(gz) * 0.05);
        ctx.strokeStyle = `rgba(37, 99, 235, ${fade.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Depth-sorted translucent holographic glass panels
      const sortedFaces = SEDAN_MESH.faces
        .map((face) => {
          const proj = face.pts.map((pt) => projectPoint(pt, w, h, yaw, pitch));
          const avgDepth = proj.reduce((s, p) => s + p.depth, 0) / proj.length;
          return { face, proj, avgDepth };
        })
        .sort((a, b) => b.avgDepth - a.avgDepth);

      for (const { face, proj } of sortedFaces) {
        const active = highlightCategory && face.zone === highlightCategory;
        ctx.beginPath();
        proj.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = active
          ? "rgba(14, 165, 233, 0.34)"
          : `rgba(56, 189, 248, ${(face.alpha ?? 0.12).toFixed(2)})`;
        ctx.fill();
      }

      // Wireframe contour edges
      for (const edge of SEDAN_MESH.edges) {
        const a = projectPoint(edge.a, w, h, yaw, pitch);
        const b = projectPoint(edge.b, w, h, yaw, pitch);
        const active = highlightCategory && edge.zone === highlightCategory;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = active
          ? "#0EA5E9"
          : edge.strong
          ? "rgba(37, 99, 235, 0.76)"
          : "rgba(14, 165, 233, 0.42)";
        ctx.lineWidth = active ? 2.4 : edge.strong ? 1.45 : 0.95;
        ctx.stroke();
      }

      // 3D Wheels & glowing turbine spokes
      for (const wheel of SEDAN_MESH.wheels) {
        const segs = 18;
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          const p = projectPoint(
            { x: wheel.cx + Math.cos(ang) * wheel.r, y: wheel.cy + Math.sin(ang) * wheel.r, z: wheel.cz },
            w,
            h,
            yaw,
            pitch
          );
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.fillStyle = "rgba(37, 99, 235, 0.16)";
        ctx.fill();
        ctx.strokeStyle = "rgba(37, 99, 235, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Inner rim + 6 spokes
        const hub = projectPoint({ x: wheel.cx, y: wheel.cy, z: wheel.cz }, w, h, yaw, pitch);
        for (let s = 0; s < 6; s++) {
          const ang = (s / 6) * Math.PI * 2 + (reducedMotion ? 0 : t * 0.25);
          const rim = projectPoint(
            {
              x: wheel.cx + Math.cos(ang) * (wheel.r * 0.72),
              y: wheel.cy + Math.sin(ang) * (wheel.r * 0.72),
              z: wheel.cz,
            },
            w,
            h,
            yaw,
            pitch
          );
          ctx.beginPath();
          ctx.moveTo(hub.x, hub.y);
          ctx.lineTo(rim.x, rim.y);
          ctx.strokeStyle = "rgba(14, 165, 233, 0.72)";
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }

      // LED Headlight volumetric glow cone
      const hlLeft = projectPoint({ x: -2.02, y: 0.68, z: 0.68 }, w, h, yaw, pitch);
      const beam = ctx.createRadialGradient(hlLeft.x, hlLeft.y, 2, hlLeft.x - 16, hlLeft.y + 4, 62);
      beam.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      beam.addColorStop(0.28, "rgba(56, 189, 248, 0.52)");
      beam.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.arc(hlLeft.x, hlLeft.y, 58, 0, Math.PI * 2);
      ctx.fill();

      // Sync projected clickable HTML hotspots smoothly (~30fps max for React state hygiene)
      if (now - lastPinSync > 42 || lastPinSync === 0) {
        lastPinSync = now;
        const pins = HOLOGRAM_ZONES.map((z) => {
          const pt = projectPoint(z.anchor, w, h, yaw, pitch);
          return {
            category: z.category,
            label: z.label,
            x: (pt.x / w) * 100,
            y: (pt.y / h) * 100,
            lx: Math.max(12, Math.min(88, ((pt.x + z.labelOffset.dx) / w) * 100)),
            ly: Math.max(10, Math.min(88, ((pt.y + z.labelOffset.dy) / h) * 100)),
          };
        });
        setProjectedPins(pins);
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);
    const onResize = () => {
      if (reducedMotion) draw(performance.now());
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [highlightCategory, projectPoint]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      yaw: yawRef.current,
      pitch: pitchRef.current,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    yawRef.current = dragRef.current.yaw + dx * 0.008;
    pitchRef.current = Math.max(0.08, Math.min(0.62, dragRef.current.pitch + dy * 0.005));
  }

  function handlePointerUp() {
    dragRef.current.active = false;
  }

  const matchingParts = activeCategory
    ? parts
        .filter((p) =>
          activeCategory === "taillight"
            ? p.category === "taillight" || p.category === "trunk"
            : p.category === activeCategory
        )
        .slice(0, 4)
    : [];

  return (
    <section id="anatomy" className="w-full py-10 sm:py-14">
      <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6">
        <div className="liquid-glass relative overflow-hidden rounded-[28px] p-5 sm:p-8 lg:p-10">
          {/* Soft radial cyan glow backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -start-10 h-80 w-96 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.22),transparent_70%)] blur-2xl"
          />

          <div className="relative grid items-center gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Right side (RTL start): Title & Guide */}
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0EA5E9]/25 bg-white/80 px-3 py-1 text-[11px] font-bold text-[#2563EB]">
                <Move3d className="h-3.5 w-3.5" />
                <span>نمای هولوگرافیک تعاملی · قابلیت چرخش</span>
              </div>

              <h2 className="mt-3.5 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                آناتومی تعاملی بدنه خودرو
              </h2>

              <p className="mt-2.5 max-w-md text-sm leading-8 text-[#475569]">
                قطعه مورد نظر را روی بدنه ۳بعدی لمس کنید تا بلافاصله لیست قطعات
                موجود را ببینید. با کشیدن ماوس یا لمس می‌توانید زاویه دید را بچرخانید.
              </p>

              {/* Quick clickable zone chips (great for mobile & keyboard) */}
              <div className="mt-5 flex flex-wrap gap-2">
                {HOLOGRAM_ZONES.map((z) => {
                  const active = activeCategory === z.category;
                  return (
                    <button
                      key={z.category}
                      type="button"
                      onMouseEnter={() => setHoveredCategory(z.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      onClick={() =>
                        setActiveCategory(active ? null : z.category)
                      }
                      className={`cursor-pointer rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-all ${
                        active
                          ? "bg-[#2563EB] text-white shadow-[0_6px_16px_rgba(37,99,235,0.3)]"
                          : "hud-chip text-[#0F172A]"
                      }`}
                    >
                      {z.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Left side (RTL end): Interactive 3D Translucent Blue Wireframe Canvas */}
            <div className="lg:col-span-7">
              <div
                ref={stageRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="relative aspect-[16/9] w-full cursor-grab touch-pan-y select-none overflow-hidden rounded-2xl active:cursor-grabbing"
                role="region"
                aria-label="مدل سه‌بعدی تعاملی بدنه خودرو"
              >
                <canvas ref={canvasRef} className="h-full w-full" />

                {/* SVG leader lines anchored to projected 3D coordinates */}
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 hidden h-full w-full sm:block"
                  aria-hidden="true"
                >
                  {projectedPins.map((pin) => {
                    const active = highlightCategory === pin.category;
                    return (
                      <line
                        key={`hl-${pin.category}`}
                        x1={pin.x}
                        y1={pin.y}
                        x2={pin.lx}
                        y2={pin.ly}
                        stroke={active ? "#2563EB" : "#0EA5E9"}
                        strokeOpacity={active ? 0.95 : 0.55}
                        strokeWidth={active ? 0.36 : 0.22}
                      />
                    );
                  })}
                </svg>

                {/* Glowing 3D-projected clickable dots */}
                {projectedPins.map((pin) => {
                  const active = highlightCategory === pin.category;
                  return (
                    <button
                      key={`hd-${pin.category}`}
                      type="button"
                      onMouseEnter={() => setHoveredCategory(pin.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveCategory(pin.category);
                      }}
                      style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                      aria-label={`انتخاب ${pin.label}`}
                      className="absolute z-20 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full"
                    >
                      <span
                        aria-hidden="true"
                        className="hud-pulse-ring absolute inset-0 rounded-full bg-[#0EA5E9]/45"
                      />
                      <span
                        className={`relative block rounded-full border-2 border-white transition-transform ${
                          active
                            ? "h-3 w-3 scale-125 bg-[#2563EB]"
                            : "h-2.5 w-2.5 bg-[#0EA5E9]"
                        }`}
                      />
                    </button>
                  );
                })}

                {/* Floating frosted-glass tooltip labels (desktop/tablet) */}
                {projectedPins.map((pin) => {
                  const active = highlightCategory === pin.category;
                  return (
                    <button
                      key={`hc-${pin.category}`}
                      type="button"
                      data-active={active}
                      onMouseEnter={() => setHoveredCategory(pin.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveCategory(pin.category);
                      }}
                      style={{ left: `${pin.lx}%`, top: `${pin.ly}%` }}
                      className="hud-chip absolute z-20 hidden -translate-x-1/2 -translate-y-1/2 cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-bold text-[#0F172A] sm:inline-flex"
                    >
                      {pin.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Quick-Preview Drawer revealed on hotspot click */}
          <AnimatePresence initial={false}>
            {activeCategory && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-6 rounded-2xl border border-[#0EA5E9]/25 bg-white/88 p-4 shadow-[0_12px_28px_rgba(15,23,42,0.06)] sm:p-5">
                  <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-sm font-extrabold text-[#0F172A] sm:text-base">
                        قطعات مرتبط با {CATEGORY_LABELS[activeCategory]}
                      </h3>
                      <span className="tabular-nums rounded-full bg-[#EDF4FB] px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                        {formatNumberFa(
                          parts.filter((p) => p.category === activeCategory).length
                        )}{" "}
                        محصول
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onFilterCategory(activeCategory)}
                        className="btn-primary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[11.5px] font-bold"
                      >
                        <span>مشاهده همه در کاتالوگ</span>
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveCategory(null)}
                        aria-label="بستن پیش‌نمایش"
                        className="btn-outline flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {matchingParts.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {matchingParts.map((part) => (
                        <Link
                          key={part.id}
                          href={`/products/${part.id}`}
                          className="flex items-center gap-3 rounded-xl border border-[#94A3B8]/18 bg-[#F8FBFF] p-2.5 transition-colors hover:border-[#2563EB]/35 hover:bg-white"
                        >
                          <img
                            src={part.imageUrl}
                            alt={part.nameFa}
                            className="part-cutout h-12 w-12 shrink-0 rounded-lg bg-white object-contain p-1"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-[#0F172A]">
                              {part.nameFa}
                            </p>
                            <p className="tabular-nums mt-0.5 text-[11.5px] font-extrabold text-[#2563EB]">
                              {formatToman(part.finalPriceToman)}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B]">
                      قطعه ثبت‌شده‌ای در این دسته پیدا نشد.
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
