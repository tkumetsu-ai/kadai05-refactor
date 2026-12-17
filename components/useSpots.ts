import { useEffect, useState } from "react";
import { getSpots, type Spot } from "@/lib/spots";

// 観光地を探す場所
export type SpotTarget = { lat: number; lon: number; name: string };

type Result = { key: string; spots: Spot[] | null }; // spots が null なら取得失敗

// 場所が変わったら、その近くの観光地を取得する。古い場所の結果が後から届いても使わない
export function useSpots(target: SpotTarget | null) {
  const [result, setResult] = useState<Result | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const key = target ? `${target.lat},${target.lon},${target.name},${retryCount}` : "";

  useEffect(() => {
    if (!key) return;
    const [lat, lon, name] = key.split(",");
    let cancelled = false;
    getSpots(Number(lat), Number(lon), name)
      .catch((error) => {
        console.error(error);
        return null;
      })
      .then((spots) => {
        if (!cancelled) setResult({ key, spots });
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  const current = result?.key === key ? result : null;
  return {
    loading: !!target && !current,
    spots: current?.spots ?? [],
    failed: current?.spots === null,
    retry: () => setRetryCount((n) => n + 1),
  };
}
