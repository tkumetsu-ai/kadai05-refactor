import { useEffect, useState } from "react";
import type { ForecastData, Place, WeatherByPlace } from "@/lib/types";
import { groupByDay, visitHours } from "@/lib/weather";

const CACHE_MINUTES = 10; // 同じ場所の天気を再取得しない時間（分）

// 場所1か所の取得結果。time：取得した時刻
type Result = { data: ForecastData | null; badKey: boolean; time: number };

// 緯度経度から、取得結果をしまうときの名前を作る（小数3桁は約100m）
function locationKey(place: { lat: number; lon: number }): string {
  return `${place.lat.toFixed(3)},${place.lon.toFixed(3)}`;
}

// 場所1か所の天気を取得する（地図の吹き出しでも使う）
export async function fetchForecast(lat: number | string, lon: number | string): Promise<Result> {
  try {
    const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
    const body = await res.json();
    if (res.ok) return { data: body, badKey: false, time: Date.now() };
    return { data: null, badKey: !!body.badKey, time: Date.now() };
  } catch {
    return { data: null, badKey: false, time: Date.now() };
  }
}

// 訪問先の天気を取得する。結果は「場所ごと」に持つので、
// 旅行を切り替えた後に古い結果が届いても、別の場所の天気と混ざらない
export function useWeather(places: Place[]) {
  const [results, setResults] = useState<Record<string, Result | undefined>>({});
  const [retryCount, setRetryCount] = useState(0);

  // 場所の組み合わせが変わったときだけ取得し直すために、1つの文字列にまとめる
  const keys = [...new Set(places.map(locationKey))].sort().join(" ");

  useEffect(() => {
    if (!keys) return;
    let cancelled = false;
    // 取得が済んでいて新しいものは除く
    const needed = keys.split(" ").filter((key) => {
      const result = results[key];
      return !result?.data || Date.now() - result.time > CACHE_MINUTES * 60 * 1000;
    });
    if (needed.length === 0) return;
    // 全部そろってから表示する（1か所ずつ出すと、一言が何度も変わってしまう）
    Promise.all(needed.map((key) => fetchForecast(...(key.split(",") as [string, string])))).then((list) => {
      if (cancelled) return;
      setResults((prev) => ({ ...prev, ...Object.fromEntries(needed.map((key, i) => [key, list[i]])) }));
    });
    return () => {
      cancelled = true;
    };
    // results は「取得済みか」を見るだけなので、変わっても取得し直さない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, retryCount]);

  const weather: WeatherByPlace = {};
  for (const place of places) {
    const result = results[locationKey(place)];
    if (!result) continue;
    const items = result.data && groupByDay(result.data)[place.date];
    weather[place.id] = {
      data: result.data,
      visitItems: result.data && items ? visitHours(items, result.data) : null,
      badKey: result.badKey,
    };
  }
  return { weather, retry: () => setRetryCount((n) => n + 1) };
}
