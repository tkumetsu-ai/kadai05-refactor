// 訪問先
export type Place = {
  id: string;
  name: string;
  address: string;
  title: string; // 検索結果の住所（画面に出すのはこちら）
  lat: number;
  lon: number;
  date: string; // 訪問日 "YYYY-MM-DD"
};

// 旅行
export type Trip = {
  id: string;
  name: string;
  date: string; // 出発日 "YYYY-MM-DD"
  places: Place[]; // 訪問日の順。同じ日の中では、訪問する順
  checked: Record<string, boolean>; // 準備できた持ち物の key → true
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

// /api/weather から届くデータ（使う項目だけ）
export type ForecastData = {
  list: Forecast[];
  city: {
    timezone: number; // タイムゾーンのずれ（秒）
    sunrise: number; // UNIX時刻（秒）
    sunset: number;
  };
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

// 画面上部のイラスト（天気の絵と、添える持ち物）
export type WxScene = "sunny" | "cloudy" | "fog" | "rain" | "snow" | "sleet" | "thunder";
export type WxProp = "hat" | "umbrella" | "scarf" | "none";

// 訪問先1件の天気の取得結果。まだ届いていなければ undefined にする
export type PlaceWeather = {
  data: ForecastData | null; // 取得できなければ null
  visitItems: Forecast[] | null; // 訪問日の日中の予報。なければ null
  badKey: boolean; // サーバーのAPIキーが未設定か、使えない
};
// 訪問先の id → 天気
export type WeatherByPlace = Record<string, PlaceWeather | undefined>;

// 検索などで見つけた場所の候補。名前のない住所だけの候補では name が空になる
export type Candidate = {
  name: string;
  address: string;
  lat: number;
  lon: number;
};
