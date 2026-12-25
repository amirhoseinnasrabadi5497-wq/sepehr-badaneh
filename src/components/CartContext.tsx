"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CartItem, Part } from "@/lib/types";

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  addItem: (part: Part, qty?: number) => boolean;
  updateQty: (partId: number, qty: number) => void;
  removeItem: (partId: number) => void;
  clearCart: () => void;
  totalCount: number;
  subtotalToman: number;
  discountToman: number;
  totalToman: number;
}

const STORAGE_KEY = "sepehr-badaneh-cart-v2";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const raw =
          window.localStorage.getItem(STORAGE_KEY) ||
          window.localStorage.getItem("sepehr-badaneh-cart-v1");
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<CartItem>[];
          if (Array.isArray(parsed)) {
            setItems(
              parsed
                .filter((x) => typeof x.partId === "number" && (x.quantity ?? 0) > 0)
                .map((x) => ({
                  partId: x.partId!,
                  sku: x.sku ?? "",
                  nameFa: x.nameFa ?? "",
                  carNameFa: x.carNameFa ?? "",
                  imageUrl: x.imageUrl ?? "",
                  priceToman: x.priceToman ?? 0,
                  discountPercent: x.discountPercent ?? 0,
                  finalPriceToman: x.finalPriceToman ?? 0,
                  stockCount: x.stockCount ?? 1,
                  isAvailable: x.isAvailable !== false,
                  quantity: Math.min(20, Math.max(1, x.quantity ?? 1)),
                }))
            );
          }
        }
      } catch {
        // ignore corrupted storage
      }
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }, [items, hydrated]);

  const addItem = useCallback((part: Part, qty = 1) => {
    if (!part.isAvailable || part.stockCount <= 0) return false;
    setItems((prev) => {
      const existing = prev.find((i) => i.partId === part.id);
      if (existing) {
        const nextQty = Math.min(part.stockCount, 20, existing.quantity + qty);
        return prev.map((i) =>
          i.partId === part.id
            ? {
                ...i,
                stockCount: part.stockCount,
                isAvailable: part.isAvailable,
                priceToman: part.priceToman,
                discountPercent: part.discountPercent,
                finalPriceToman: part.finalPriceToman,
                quantity: nextQty,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          partId: part.id,
          sku: part.sku,
          nameFa: part.nameFa,
          carNameFa: part.carNameFa ?? "",
          imageUrl: part.imageUrl,
          priceToman: part.priceToman,
          discountPercent: part.discountPercent,
          finalPriceToman: part.finalPriceToman,
          stockCount: part.stockCount,
          isAvailable: part.isAvailable,
          quantity: Math.min(part.stockCount, 20, qty),
        },
      ];
    });
    return true;
  }, []);

  const updateQty = useCallback((partId: number, qty: number) => {
    setItems((prev) =>
      prev
        .map((i) => {
          if (i.partId !== partId) return i;
          const clamped = Math.min(Math.max(1, i.stockCount), 20, qty);
          return { ...i, quantity: clamped };
        })
        .filter((i) => i.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((partId: number) => {
    setItems((prev) => prev.filter((i) => i.partId !== partId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totals = useMemo(() => {
    let totalCount = 0;
    let subtotalToman = 0;
    let totalToman = 0;
    for (const item of items) {
      totalCount += item.quantity;
      subtotalToman += item.priceToman * item.quantity;
      totalToman += item.finalPriceToman * item.quantity;
    }
    return {
      totalCount,
      subtotalToman,
      discountToman: Math.max(0, subtotalToman - totalToman),
      totalToman,
    };
  }, [items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      isOpen,
      setOpen,
      addItem,
      updateQty,
      removeItem,
      clearCart,
      ...totals,
    }),
    [items, isOpen, addItem, updateQty, removeItem, clearCart, totals]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
