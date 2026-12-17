//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
//予報データの読み取り（天気の種類・降水量・日ごとの整理）
//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

import { localHour, localTime } from "@/lib/date";
import type { Forecast, ForecastData, WxType } from "@/lib/types";

// 訪問時間とみなす時間帯（6時〜21時）。一言と持ち物の判断に使う
export const DAYTIME = [6, 21];

// 天気の種類ごとの日本語名と「悪さ」の順位（1日の代表天気を決めるのに使う）
const WX_TYPES: Record<WxType, { label: string; rank: number }> = {
    clear:       { label: "晴れ",         rank: 0 },
    clearNight:  { label: "晴れ",         rank: 0 },
    partly:      { label: "晴れ時々くもり", rank: 1 },
    partlyNight: { label: "晴れ時々くもり", rank: 1 },
    cloudy:      { label: "くもり",       rank: 2 },
    fog:         { label: "霧",           rank: 3 },
    drizzle:     { label: "小雨",         rank: 4 },
    rain:        { label: "雨",           rank: 5 },
    sleet:       { label: "みぞれ",       rank: 6 },
    snow:        { label: "雪",           rank: 7 },
    heavyRain:   { label: "強い雨",       rank: 8 },
    thunder:     { label: "雷雨",         rank: 9 }
};

// 予報1件（3時間分）から天気の種類を判定する
// 天気IDの一覧：https://openweathermap.org/weather-conditions
export function wxType(item: Forecast): WxType{
    const id    = item.weather[0].id;
    const night = item.sys && item.sys.pod === "n";   // pod：d＝昼、n＝夜
    if(id >= 200 && id < 300) return "thunder";
    if(id >= 300 && id < 400) return "drizzle";
    if(id === 511)            return "sleet";
    if(id >= 500 && id < 600) return (id >= 502 && id <= 504) || id === 522 || id === 531 ? "heavyRain" : "rain";
    if(id >= 611 && id <= 616) return "sleet";
    if(id >= 600 && id < 700) return "snow";
    if(id >= 700 && id < 800) return "fog";
    if(id === 800)            return night ? "clearNight" : "clear";
    if(id === 801 || id === 802) return night ? "partlyNight" : "partly";
    return "cloudy";
}

// 3時間分の降水量（雨＋雪、mm）
export function precipitation(item: Forecast): number{
    return ((item.rain && item.rain["3h"]) || 0) + ((item.snow && item.snow["3h"]) || 0);
}

export function wxLabel(type: WxType): string{
    return WX_TYPES[type].label;
}

// 複数の予報の中で、いちばん「悪い」天気の種類を返す（傘が必要かなどが分かりやすいように）
// items は1件以上あること
export function wxWorst(items: Forecast[]): WxType{
    return items.map(wxType).reduce((a, b) => WX_TYPES[b].rank > WX_TYPES[a].rank ? b : a);
}

// 3時間ごとの予報を、現地の日付ごとにまとめる → { "2026-12-24": [予報, ...], ... }
export function groupByDay(data: ForecastData): Record<string, Forecast[]>{
    const days: Record<string, Forecast[]> = {};
    data.list.forEach(function(item){
        const day = localTime(item.dt, data.city.timezone).slice(0, 10);
        if(!days[day]) days[day] = [];
        days[day].push(item);
    });
    return days;
}

// 1日分の予報のうち、訪問時間帯（DAYTIME）のものだけにする。残っていなければ全部使う
export function visitHours(items: Forecast[], data: ForecastData): Forecast[]{
    const daytime = items.filter(function(i){
        const hour = localHour(i, data.city.timezone);
        return hour >= DAYTIME[0] && hour <= DAYTIME[1];
    });
    return daytime.length ? daytime : items;
}
