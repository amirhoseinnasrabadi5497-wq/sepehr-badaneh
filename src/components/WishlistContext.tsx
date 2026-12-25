"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

interface WishlistContextValue {
  ids: number[];
  has: (partId: number) => boolean;
  toggle: (partId: number) => boolean;
  clear: () => void;
  count: number;
}

const STORAGE_KEY = "sepehr-badaneh-wishlist-v1";
const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setIds(parsed.filter((n): n is number => Number.isInteger(n) && n > 0));
          }
        }
      } catch {
        // ignore corrupted storage
      }
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // ignore quota errors
    }
  }, [ids, hydrated]);

  const has = useCallback((partId: number) => ids.includes(partId), [ids]);

  const toggle = useCallback((partId: number) => {
    let added = false;
    setIds((prev) => {
      if (prev.includes(partId)) {
        added = false;
        return prev.filter((id) => id !== partId);
      }
      added = true;
      return [...prev, partId];
    });
    return added;
  }, []);

  const clear = useCallback(() => setIds([]), []);

  const value = useMemo(
    () => ({ ids, has, toggle, clear, count: ids.length }),
    [ids, has, toggle, clear]
  );

  return (
    <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used within WishlistProvider");
  return ctx;
}
