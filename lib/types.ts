export type Place = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  date: string; // "YYYY-MM-DD"
};

// 予報1件（3時間分）。OpenWeather の5日間予報のうち、使う項目だけ
export type Forecast = {
  dt: number; // UNIX時刻（秒）
  main: {
    temp: number;
    feels_like: number;
    humidity: number;
  };
  weather: { id: number }[]; // 天気ID
  wind: { speed: number };
  pop: number; // 降水確率（0〜1）
  rain?: { "3h": number }; // 雨のときだけ入る
  snow?: { "3h": number }; // 雪のときだけ入る
  sys?: { pod: string }; // "d"＝昼、"n"＝夜
};

// 訪問先と、その訪問日の日中の予報
export type PlaceForecast = {
  place: Place;
  visitItems: Forecast[] | null; // 予報がなければ null
};

// 持ち物1件
export type ChecklistItem = {
  key: string;
  label: string;
  category: string;
  badge: string; // 理由の短い言葉
  places: string[]; // 当てはまる訪問先の名前
  level: number; // 理由の強さ
};

// 天気の種類
export type WxType =
  | "clear" | "clearNight" | "partly" | "partlyNight" | "cloudy" | "fog"
  | "drizzle" | "rain" | "sleet" | "snow" | "heavyRain" | "thunder";
