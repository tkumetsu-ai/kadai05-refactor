import { WeatherIcon } from "@/components/WeatherIcon";
import { weatherStats } from "@/lib/checklist";
import { formatDay, localHour, localTime, todayString } from "@/lib/date";
import { timelineDays } from "@/lib/schedule";
import type { Forecast, ForecastData, Place, PlaceWeather, Trip, WeatherByPlace } from "@/lib/types";
import { DAYTIME, wxType, wxWorst } from "@/lib/weather";

type Props = {
  trip: Trip;
  weather: WeatherByPlace;
  selectedPlaceId: string | null;
  onSelectPlace: (id: string) => void;
  onEditPlace: (id: string) => void;
};

// 旅程（日ごとの訪問先）。順番や日にちを変える操作は段階5で付ける
export default function Timeline({ trip, weather, selectedPlaceId, onSelectPlace, onEditPlace }: Props) {
  if (trip.places.length === 0) {
    return (
      <div id="timeline">
        <p className="empty">上の欄から、行きたい場所を追加してください。</p>
      </div>
    );
  }
  return (
    <div id="timeline">
      {timelineDays(trip).map((day) => {
        const places = trip.places.filter((p) => p.date === day);
        return (
          <section key={day} className={places.length ? undefined : "no-stops"}>
            <h2>{formatDay(day)}</h2>
            <ol data-day={day}>
              {places.map((place) => (
                <Stop
                  key={place.id}
                  place={place}
                  number={trip.places.indexOf(place) + 1}
                  weather={weather[place.id]}
                  selected={place.id === selectedPlaceId}
                  onSelect={() => onSelectPlace(place.id)}
                  onEdit={() => onEditPlace(place.id)}
                />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

type StopProps = {
  place: Place;
  number: number;
  weather: PlaceWeather | undefined;
  selected: boolean;
  onSelect: () => void;
  onEdit: () => void;
};

// 訪問先1件
function Stop({ place, number, weather, selected, onSelect, onEdit }: StopProps) {
  return (
    <li className={selected ? "stop selected" : "stop"} data-id={place.id}>
      {/* 番号も、名前と同じように押して選べる（キーボードでは名前のボタンを使う） */}
      <div className="stop-line">
        <button type="button" className="num-button" tabIndex={-1} aria-hidden="true" onClick={onSelect}>
          <span className="num">{number}</span>
        </button>
      </div>
      <div className="stop-body">
        <div className="stop-row">
          <button type="button" className="stop-name" onClick={onSelect}>
            <b>{place.name}</b>
            <span>{place.title}</span>
          </button>
          <StopWeather place={place} weather={weather} />
          {/* 段階5でメニュー（日付を変更・上へ・下へなど）に変える */}
          <button type="button" className="round edit-stop" aria-label={`${place.name}を編集`} aria-haspopup="dialog" onClick={onEdit}>
            …
          </button>
        </div>
        {weather?.data && weather.visitItems && <Hours items={weather.visitItems} city={weather.data.city} />}
      </div>
    </li>
  );
}

// 右側の天気の欄（予報がなければ、その理由を短く出す）
function StopWeather({ place, weather }: { place: Place; weather: PlaceWeather | undefined }) {
  const items = weather?.visitItems;
  if (items) {
    const stats = weatherStats(items);
    return (
      <div className="stop-weather">
        <WeatherIcon type={wxWorst(items)} size={52} />
        <div className="stop-temp">
          <b>
            {stats.maxTemp}°/{stats.minTemp}°
          </b>
          {stats.hasSnow ? "雪" : "雨"} {stats.maxPop}%
        </div>
      </div>
    );
  }
  let text = "予報はまだ";
  if (!weather) text = "確認中";
  else if (!weather.data) text = "取得できません";
  else if (place.date < todayString()) text = "終了";
  return (
    <div className="stop-weather">
      <div className="stop-temp">{text}</div>
    </div>
  );
}

// 3時間ごとの予報（押すと開く）
function Hours({ items, city }: { items: Forecast[]; city: ForecastData["city"] }) {
  const tz = city.timezone;
  // 予報の最終日は、途中の時刻までしか届かない
  const lastHour = localHour(items[items.length - 1], tz);
  const partial = lastHour < DAYTIME[1] ? `この日は、まだ${lastHour}時までの予報です。` : "";
  // 日の出・日の入りはAPIが「今日」の分しか返さないので、目安として表示する
  const sun = (time: number) => localTime(time, tz).slice(11, 16);
  return (
    <details>
      <summary>時間ごとの予報</summary>
      <ul className="hours">
        {items.map((item) => (
          <li key={item.dt}>
            <span>{localHour(item, tz)}時</span>
            <WeatherIcon type={wxType(item)} size={40} />
            <b>{Math.round(item.main.temp)}°</b>
            <span>{Math.round(item.pop * 100)}%</span>
            <span>風 {Math.round(item.wind.speed)}m</span>
          </li>
        ))}
      </ul>
      <p className="note">
        {partial}日の出 {sun(city.sunrise)}ごろ、日の入 {sun(city.sunset)}ごろ
      </p>
    </details>
  );
}
