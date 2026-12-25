"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { MotionConfig } from "framer-motion";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { ScrollSpeedRail } from "./ScrollSpeedRail";
import { HeroSection } from "./HeroSection";
import { CarShowcaseGrid } from "./CarShowcaseGrid";
import { ProductCategoriesGrid } from "./ProductCategoriesGrid";
import { FeaturedShowcase } from "./FeaturedShowcase";
import { BodyBlueprintScroll } from "./BodyBlueprintScroll";
import { HomepageSections } from "./HomepageSections";
import { CarPartsModal } from "./CarPartsModal";
import { CartDrawer } from "./CartDrawer";
import type { Car, Part, PartCategory, StoreSettings } from "@/lib/types";

interface StorefrontClientProps {
  initialCars: Car[];
  initialParts: Part[];
  initialStats: {
    totalParts: number;
    inStockParts: number;
    unavailableParts: number;
    discountedParts: number;
    totalUnits: number;
    totalSold: number;
    totalCars: number;
    allOutOfStock: boolean;
  };
  settings: StoreSettings;
}

export function StorefrontClient({
  initialCars,
  initialParts,
  initialStats,
  settings,
}: StorefrontClientProps) {
  const router = useRouter();
  const [cars, setCars] = useState<Car[]>(initialCars);
  const [parts, setParts] = useState<Part[]>(initialParts);
  const [activeCar, setActiveCar] = useState<Car | null>(null);
  const [modalCategory, setModalCategory] = useState<PartCategory | "all">("all");

  const stats = {
    ...initialStats,
    totalParts: parts.length,
    inStockParts: initialStats.allOutOfStock
      ? 0
      : parts.filter((p) => p.isAvailable && p.stockCount > 0).length,
    discountedParts: parts.filter((p) => p.discountAmountToman > 0 || p.discountPercent > 0).length,
    totalUnits: parts.reduce((acc, p) => acc + p.stockCount, 0),
    totalSold: parts.reduce((acc, p) => acc + p.soldCount, 0),
    totalCars: cars.length,
  };

  const refreshLiveData = useCallback(async () => {
    try {
      const [carsRes, partsRes] = await Promise.all([
        fetch("/api/cars", { cache: "no-store" }),
        fetch("/api/parts", { cache: "no-store" }),
      ]);
      if (carsRes.ok) setCars((await carsRes.json()).cars);
      if (partsRes.ok) setParts((await partsRes.json()).parts);
    } catch {
      // keep existing state on transient error
    }
  }, []);

  const handleOpenCar = useCallback((car: Car, category: PartCategory | "all" = "all") => {
    setModalCategory(category);
    setActiveCar(car);
  }, []);

  const handleQuickSearch = useCallback(
    (filters: {
      manufacturer: "all" | "ایران‌خودرو" | "سایپا";
      carSlug: string;
      category: PartCategory | "all";
    }) => {
      const sp = new URLSearchParams();
      if (filters.manufacturer !== "all") sp.set("manufacturer", filters.manufacturer);
      if (filters.carSlug) sp.set("car", filters.carSlug);
      if (filters.category !== "all") sp.set("category", filters.category);
      router.push(`/products${sp.toString() ? `?${sp.toString()}` : ""}`);
    },
    [router]
  );

  const handleFilterFromBlueprint = useCallback(
    (cat: PartCategory) => {
      router.push(`/products?category=${cat}`);
    },
    [router]
  );

  const activeCarParts = activeCar
    ? parts.filter(
        (p) =>
          p.carId === activeCar.id || p.compatibleCarIds.includes(activeCar.id)
      )
    : [];

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative w-full min-h-screen overflow-x-hidden text-[#13294b]">
        <Navbar announcementText={settings.announcementText} />
        <div className="hidden xl:block">
          <ScrollSpeedRail />
        </div>

        <main className="overflow-x-clip">
          <HeroSection
            stats={stats}
            cars={cars}
            onSelectCar={handleOpenCar}
            onQuickSearch={handleQuickSearch}
          />
          <CarShowcaseGrid cars={cars} onSelectCar={(car) => handleOpenCar(car, "all")} />
          <ProductCategoriesGrid parts={parts} />
          <FeaturedShowcase parts={parts} />
          <BodyBlueprintScroll
            parts={parts}
            onFilterCategory={handleFilterFromBlueprint}
          />
          <HomepageSections />
        </main>

        <Footer
          contactPhone={settings.contactPhone}
          contactAddress={settings.contactAddress}
          contactHours={settings.contactHours}
        />

        <CarPartsModal
          car={activeCar}
          parts={activeCarParts}
          initialCategory={modalCategory}
          onClose={() => setActiveCar(null)}
        />
        <CartDrawer onOrderCompleted={refreshLiveData} />
      </div>
    </MotionConfig>
  );
}
