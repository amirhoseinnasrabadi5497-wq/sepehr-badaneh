"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { MotionConfig } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Navbar } from "./Navbar";
import { CarPartsView } from "./CarPartsView";
import { CartDrawer } from "./CartDrawer";
import type { Car, Part } from "@/lib/types";

interface CarPageClientProps {
  initialCar: Car;
  initialParts: Part[];
}

export function CarPageClient({ initialCar, initialParts }: CarPageClientProps) {
  const [car, setCar] = useState(initialCar);
  const [parts, setParts] = useState(initialParts);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/cars/${car.slug}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setCar(d.car);
        setParts(d.parts);
      }
    } catch {
      // keep existing state
    }
  }, [car.slug]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f8fafc]">
        <Navbar compact />

        <main className="mx-auto w-full max-w-7xl px-4 pb-20 pt-8 sm:px-6">
          <div className="mb-5">
            <Link
              href="/#cars"
              className="btn-outline inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <ArrowRight className="h-3.5 w-3.5 text-[#2563eb]" />
              <span>بازگشت به فهرست خودروها</span>
            </Link>
          </div>

          <CarPartsView car={car} parts={parts} />
        </main>

        <CartDrawer onOrderCompleted={refresh} />
      </div>
    </MotionConfig>
  );
}
