//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
//旅行の保存・読み込み（localStorage）
//  localStorage はブラウザにしかないので、loadTrips と saveTrips は画面が動き始めてから呼ぶ
//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

import { byDate, todayString } from "@/lib/date";
import type { Place, Trip } from "@/lib/types";

const STORAGE_KEY = "weather-trips";    // 旅行を保存する localStorage のキー（元のアプリと同じ）

// 保存されている形。以前の形式（1つの旅行に住所が1つ）では places がなく、id が数値のこともある
type SavedPlace = Omit<Place, "id"> & { id: string | number };
type SavedTrip = {
    id: string | number;
    name: string;
    date: string;
    places?: SavedPlace[];
    checked?: Record<string, boolean>;
    title?: string;
    address?: string;
    lat?: number;
    lon?: number;
};

export function loadTrips(): Trip[]{
    const saved: SavedTrip[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return saved.map(migrateTrip);
}

// 以前の形式で保存されたデータを今の形式に直す。id は文字列にそろえる
function migrateTrip(trip: SavedTrip): Trip{
    const places = trip.places || oldPlace(trip);
    return {
        id: String(trip.id),
        name: trip.name,
        date: trip.date,
        places: places.map(p => ({ ...p, id: String(p.id) })).sort(byDate),
        checked: trip.checked || {}
    };
}
function oldPlace(trip: SavedTrip): SavedPlace[]{
    if(trip.lat === undefined || trip.lon === undefined) return [];
    const title = trip.title || "";
    return [{ id: trip.id, name: title, address: trip.address || "", title: title, lat: trip.lat, lon: trip.lon, date: trip.date }];
}

// 出発日の早い順に並べて保存し、並べた結果を返す
export function saveTrips(trips: Trip[]): Trip[]{
    const sorted = [...trips].sort(byDate);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
    return sorted;
}

// 旅行に含まれる日（訪問先がある日。なければ出発日）
export function tripDays(trip: Trip): string[]{
    return trip.places.length ? [...new Set(trip.places.map(p => p.date))] : [trip.date];
}

// 最初に選ぶ旅行：これから行く旅行のうち一番近いもの（なければ最初の旅行）
export function firstTripId(trips: Trip[]): string | null{
    const next = trips.find(t => tripDays(t).slice(-1)[0] >= todayString()) || trips[0];
    return next ? next.id : null;
}
