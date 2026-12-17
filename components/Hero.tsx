import { WeatherIcon, WeatherScene } from "@/components/WeatherIcon";
import { weatherStats } from "@/lib/checklist";
import { formatDay, formatShortDay, localHour, shiftDay, todayString } from "@/lib/date";
import { buildMessage, type Message } from "@/lib/message";
import { tripDays } from "@/lib/storage";
import type { Forecast, Trip, WeatherByPlace } from "@/lib/types";
import { wxWorst } from "@/lib/weather";

type Props = {
  trip: Trip;
  day: string;
  weather: WeatherByPlace;
  onSelectDay: (day: string) => void;
  onRetry: () => void;
};

// 空色の部分：一言メッセージと大きな天気
export default function Hero({ trip, day, weather, onSelectDay, onRetry }: Props) {
  const hasPlaces = trip.places.length > 0;
  const { message, items, canRetry } = heroContent(trip, day, weather);
  const stats = items.length ? weatherStats(items) : null;

  return (
    <div className="hero-body">
      <div className="hero-text">
        <p id="hero-date">{hasPlaces ? `${formatDay(day)}のお天気` : `${formatDay(trip.date)}出発`}</p>
        <h1 id="hero-title">
          {message.title.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h1>
        <p id="hero-note">
          {splitPhrases(message.text).map((phrase, i) => (
            <span key={i}>{phrase}</span>
          ))}
          {canRetry && (
            <>
              <br />
              <button type="button" className="button" style={{ marginTop: 12 }} onClick={onRetry}>
                もう一度試す
              </button>
            </>
          )}
        </p>
        <div id="day-chips" role="group" aria-label="日付を選ぶ">
          {hasPlaces &&
            tripDays(trip).map((d) => {
              const dayItems = trip.places.filter((p) => p.date === d).flatMap((p) => weather[p.id]?.visitItems || []);
              return (
                <button key={d} type="button" aria-pressed={d === day} onClick={() => onSelectDay(d)}>
                  {dayItems.length > 0 && <WeatherIcon type={wxWorst(dayItems)} size={34} />}
                  <span>{formatShortDay(d)}</span>
                </button>
              );
            })}
        </div>
      </div>
      <div className="hero-weather">
        <div id="hero-scene">
          <WeatherScene scene={message.scene} prop={message.prop} />
        </div>
        <div id="hero-temp">
          {stats && (
            <>
              <b>{stats.maxTemp}°</b>
              <span>最低 {stats.minTemp}°</span>
              <span>
                {stats.hasSnow ? "雪" : "雨"} {stats.maxPop}%
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// 「、」「。」の後で文を区切る。区切りごとにまとめて表示し、言葉の途中で改行されないようにする
function splitPhrases(text: string): string[] {
  return text.match(/[^、。]+[、。]*/g) || [];
}

// 選んでいる日の一言と、その日の予報（items）を決める
function heroContent(trip: Trip, day: string, weather: WeatherByPlace): { message: Message; items: Forecast[]; canRetry?: boolean } {
  const show = (line1: string, line2: string, text: string, scene: Message["scene"], prop: Message["prop"] = "none") => ({
    message: { title: [line1, line2], text, scene, prop } as Message,
    items: [],
  });
  if (trip.places.length === 0) return show("どこへ行こう？", "行き先を追加してね", "場所の名前か住所で探せます。", "sunny", "hat");

  const results = trip.places.filter((p) => p.date === day).map((p) => weather[p.id]);

  // 予報がある：その日のすべての訪問先の予報をまとめて、一言を決める
  const slots = results
    .flatMap((r) => {
      if (!r?.data || !r.visitItems) return [];
      const tz = r.data.city.timezone;
      return r.visitItems.map((item) => ({ hour: localHour(item, tz), item }));
    })
    .sort((a, b) => a.hour - b.hour);
  if (slots.length) return { message: buildMessage(slots), items: slots.map((s) => s.item) };

  // 予報がない：その理由を伝える
  if (results.some((r) => !r)) return show("お天気を", "確認しています", "", "cloudy");
  if (results.some((r) => r?.badKey)) {
    return { ...show("お天気を", "取得できませんでした", "サーバーに設定したAPIキーを確認してください。", "cloudy"), canRetry: true };
  }
  if (results.some((r) => !r?.data)) {
    return { ...show("お天気を", "取得できませんでした", "通信の状態を確認してください。", "cloudy"), canRetry: true };
  }
  if (day < todayString()) return show("おつかれさま。", "楽しい旅だったかな", "この日は過ぎているので、予報はありません。", "sunny", "hat");
  return show(
    "天気予報は",
    "もう少し待ってね",
    `予報が見られるのは5日前からです。${formatDay(shiftDay(day, -5))}ごろにまた見に来てください。`,
    "cloudy",
  );
}
