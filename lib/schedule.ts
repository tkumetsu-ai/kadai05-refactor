//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
//日程の計算（旅程に出す日・訪問先の並べ替え）
//  渡された旅行は書き換えず、新しい並びや新しい旅行を返す
//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

import { byDate, daysBetween, shiftDay } from "@/lib/date";
import { tripDays } from "@/lib/storage";
import type { Trip } from "@/lib/types";

// 訪問先の並び。1件が「どの訪問先を、どの日に」を表す
export type ScheduleItem = { id: string; date: string };

// 旅程に出す日：出発日から最後の訪問日まで（訪問先がない日も含む）＋次の日
// 訪問先がない日も出しておくと、そこへドラッグして移せる
export function timelineDays(trip: Trip): string[]{
    const days = tripDays(trip);
    const first = trip.date < days[0] ? trip.date : days[0];
    const last = days[days.length - 1];
    const length = daysBetween(first, last);
    const list = length <= 10   // 間が空きすぎる旅行では、訪問先がある日だけにする
        ? Array.from({ length: length + 1 }, (_, i) => shiftDay(first, i))
        : days;
    return [...list, shiftDay(last, 1)];
}

// 今の並び
export function savedOrder(trip: Trip): ScheduleItem[]{
    return trip.places.map(p => ({ id: p.id, date: p.date }));
}

// 訪問先を order の順番・日付にした旅行を返す。order にない訪問先は、日付を変えずに後ろへ回す
export function applySchedule(trip: Trip, order: ScheduleItem[]): Trip{
    const rank = (id: string) => {
        const i = order.findIndex(o => o.id === id);
        return i < 0 ? order.length : i;
    };
    const places = [...trip.places]
        .sort((a, b) => rank(a.id) - rank(b.id))
        .map(p => ({ ...p, date: order.find(o => o.id === p.id)?.date ?? p.date }))
        .sort(byDate);
    return { ...trip, places };
}

// 1つ上（-1）・下（1）に動かした並びを返す。日の端まで行くと、となりの日に移る。動かせなければ null
export function moveStep(trip: Trip, id: string, step: -1 | 1): ScheduleItem[] | null{
    const days = timelineDays(trip).map(day => ({
        day: day,
        ids: trip.places.filter(p => p.date === day).map(p => p.id)
    }));
    const d = days.findIndex(x => x.ids.includes(id));
    if(d < 0) return null;
    const ids = days[d].ids;
    const i = ids.indexOf(id);
    const next = days[d + step];
    if(ids[i + step] !== undefined){
        [ids[i], ids[i + step]] = [ids[i + step], ids[i]];
    }else if(next){
        ids.splice(i, 1);
        if(step > 0) next.ids.unshift(id);
        else next.ids.push(id);
    }else return null;
    return days.flatMap(x => x.ids.map(v => ({ id: v, date: x.day })));
}

// 指定した日の最後に移した並びを返す。日付が変わらなければ null
export function moveToDate(trip: Trip, id: string, date: string): ScheduleItem[] | null{
    const order = savedOrder(trip);
    const item = order.find(o => o.id === id);
    if(!item || item.date === date) return null;
    return [...order.filter(o => o !== item), { id: id, date: date }].sort(byDate);
}
