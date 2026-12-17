//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
//旅行と訪問先の変更
//  渡された旅行は書き換えず、変更後の新しい旅行を返す（保存は呼び出し側で行う）
//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

import { byDate, daysBetween, newId, shiftDay } from "@/lib/date";
import { tripDays } from "@/lib/storage";
import type { Candidate, Place, Trip } from "@/lib/types";

// 訪問先を入れ替える。訪問日の順に並べ、同じ日の中では渡した順を保つ
export function withPlaces(trip: Trip, places: Place[]): Trip{
    return { ...trip, places: [...places].sort(byDate) };
}

// 検索などで見つけた場所から、訪問先を作る
export function makePlace(found: Candidate, date: string): Place{
    return {
        id: newId(), name: found.name || found.address, address: found.address, title: found.address,
        lat: found.lat, lon: found.lon, date: date
    };
}

// 旅行の名前と出発日を変える。出発日を変えたら、訪問日も同じ日数だけずらす
export function editTrip(trip: Trip, name: string, date: string): Trip{
    const diff = daysBetween(trip.date, date);
    return { ...trip, name: name, date: date, places: trip.places.map(p => ({ ...p, date: shiftDay(p.date, diff) })) };
}

// date にいちばん近い予定の日（予定がなければ出発日）と、そこから離れている日数
export function nearestDay(trip: Trip, date: string): { day: string; distance: number }{
    const gap = (day: string) => Math.abs(daysBetween(day, date));
    const day = tripDays(trip).reduce((a, b) => gap(b) < gap(a) ? b : a);
    return { day: day, distance: gap(day) };
}
