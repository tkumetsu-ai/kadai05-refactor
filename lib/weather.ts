//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
//予報データの読み取り（天気の種類・降水量）
//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

import type { Forecast, WxType } from "@/lib/types";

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
