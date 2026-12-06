"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/tx";

export type Holding = {
  mint: string; symbol: string; name: string; image: string | null; amount: number;
  priceUsd: number | null; valueUsd: number | null; change24h: number | null;
};

export function useHoldings() {
  const [data, setData] = useState<{ totalUsd: number | null; rows: Holding[]; error?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api("/api/wallet"));
    } catch (e: any) {
      setData({ totalUsd: null, rows: [], error: e.message });
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  return { data, loading, reload: load };
}
