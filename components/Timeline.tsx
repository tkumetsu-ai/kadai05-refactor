import { useCallback, useEffect, useRef, useState } from "react";
import Sortable from "sortablejs";
import StopMenu, { type MenuAction, type MenuState } from "@/components/StopMenu";
import { WeatherIcon } from "@/components/WeatherIcon";
import { weatherStats } from "@/lib/checklist";
import { formatDay, localHour, localTime, todayString } from "@/lib/date";
import { moveStep, timelineDays, type ScheduleItem } from "@/lib/schedule";
import type { Forecast, ForecastData, Place, PlaceWeather, Trip, WeatherByPlace } from "@/lib/types";
import { DAYTIME, wxType, wxWorst } from "@/lib/weather";

// 動かしたあとに選んでおく部分（つまみか「…」）。n は指示のたびに増やす
export type StopFocus = { placeId: string; part: ".grip" | ".edit-stop"; n: number };

type Props = {
  trip: Trip;
  weather: WeatherByPlace;
  selectedPlaceId: string | null;
  focus: StopFocus | null;
  onSelectPlace: (id: string) => void;
  onMove: (order: ScheduleItem[], placeId: string, part: StopFocus["part"]) => void;
  onMenuAction: (placeId: string, action: "date" | "edit" | "delete") => void;
};

// 旅程（日ごとの訪問先）。ドラッグ・つまみの↑↓キー・「…」メニューで、順番や日にちを変えられる
export default function Timeline(props: Props) {
  // ドラッグ中は表示を変えない（作り直すとドラッグが途切れるので、ドラッグを始めたときの内容を出し続ける）
  const [frozen, setFrozen] = useState<Props | null>(null);
  const { trip, weather, selectedPlaceId, focus } = frozen ?? props;
  const latest = useRef(props); // ドラッグが終わったときに使う、最新の関数
  useEffect(() => {
    latest.current = props;
  });
  const area = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  // 開いているときに同じ「…」を押したら、閉じるだけにする（外側を押した扱いで、先に閉じている）
  const lastClosed = useRef({ placeId: "", time: 0 });
  // time：閉じた・押したときの、イベントの時刻（ミリ秒）
  const closeMenu = useCallback((time: number) => {
    setMenu((prev) => {
      if (prev) lastClosed.current = { placeId: prev.placeId, time };
      return null;
    });
  }, []);
  function openMenu(placeId: string, anchor: HTMLElement, time: number) {
    if (lastClosed.current.placeId === placeId && time - lastClosed.current.time < 300) return;
    setMenu((prev) => ({ placeId, anchor, canMoveUp: moveStep(trip, placeId, -1) !== null, n: (prev?.n ?? 0) + 1 }));
  }

  // 1つ上・下へ動かす。日の端まで行くと、となりの日に移る
  function moveBy(placeId: string, step: -1 | 1, part: StopFocus["part"]) {
    const order = moveStep(trip, placeId, step);
    if (order) props.onMove(order, placeId, part);
  }

  function handleMenu(placeId: string, action: MenuAction) {
    if (action === "up" || action === "down") moveBy(placeId, action === "up" ? -1 : 1, ".edit-stop");
    else props.onMenuAction(placeId, action);
  }

  // ＝＝＝ ドラッグ＆ドロップ（SortableJS）＝＝＝
  const days = trip.places.length ? timelineDays(trip) : [];
  const daysKey = days.join(" ");
  useEffect(() => {
    const lists = [...(area.current?.querySelectorAll<HTMLOListElement>("ol") ?? [])];
    const sortables = lists.map((list) =>
      Sortable.create(list, {
        group: "timeline", // 同じグループの日どうしで移動できる
        animation: 180,
        forceFallback: true, // どのブラウザでも同じ見た目で動かす
        fallbackTolerance: 5, // 少し動いただけなら、クリックとして扱う
        delay: 180, // スマホでは長押しで開始（画面のスクロールと区別する）
        delayOnTouchOnly: true,
        touchStartThreshold: 5,
        filter: "details, .edit-stop", // ここからはドラッグを始めない
        preventOnFilter: false,
        ghostClass: "drag-ghost",
        fallbackClass: "drag-item",
        onStart: () => {
          setFrozen(latest.current);
          document.body.classList.add("dragging");
        },
        onEnd: (e) => {
          document.body.classList.remove("dragging");
          // 画面の並びを読み取ってから、SortableJS が動かした要素を元の場所に戻す
          // （画面の中身は React が作るので、並べ替えは保存したデータから作り直してもらう）
          const order = readOrder(area.current);
          e.item.remove();
          e.from.insertBefore(e.item, e.from.children[e.oldIndex ?? 0] ?? null);
          setFrozen(null);
          const placeId = e.item.dataset.id;
          if (placeId) latest.current.onMove(order, placeId, ".grip");
        },
      }),
    );
    return () => sortables.forEach((s) => s.destroy());
  }, [daysKey]);

  // 動かした訪問先のつまみか「…」を選び直す（キーボードで続けて動かせるように）
  useEffect(() => {
    if (!focus) return;
    area.current?.querySelector<HTMLElement>(`.stop[data-id="${CSS.escape(focus.placeId)}"] ${focus.part}`)?.focus();
  }, [focus]);

  if (trip.places.length === 0) {
    return (
      <div id="timeline" ref={area}>
        <p className="empty">上の欄から、行きたい場所を追加してください。</p>
      </div>
    );
  }
  return (
    <div id="timeline" ref={area}>
      {days.map((day) => {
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
                  onSelect={() => props.onSelectPlace(place.id)}
                  onMoveKey={(step) => moveBy(place.id, step, ".grip")}
                  onOpenMenu={(anchor, time) => openMenu(place.id, anchor, time)}
                />
              ))}
            </ol>
          </section>
        );
      })}
      <StopMenu menu={menu} onAction={handleMenu} onClosed={closeMenu} />
    </div>
  );
}

// 画面の並びを読み取る → [{ id, date }, ...]
function readOrder(area: HTMLElement | null): ScheduleItem[] {
  return [...(area?.querySelectorAll<HTMLElement>(".stop") ?? [])].map((el) => ({
    id: el.dataset.id ?? "",
    date: el.closest("ol")?.dataset.day ?? "",
  }));
}

type StopProps = {
  place: Place;
  number: number;
  weather: PlaceWeather | undefined;
  selected: boolean;
  onSelect: () => void;
  onMoveKey: (step: -1 | 1) => void;
  onOpenMenu: (anchor: HTMLElement, time: number) => void;
};

// 訪問先1件
function Stop({ place, number, weather, selected, onSelect, onMoveKey, onOpenMenu }: StopProps) {
  return (
    <li className={selected ? "stop selected" : "stop"} data-id={place.id}>
      {/* つまみ：ドラッグするか、選んで↑↓キーで動かす */}
      <button
        type="button"
        className="grip"
        title="ドラッグで移動"
        aria-label={`${place.name}を移動（上下の矢印キー）`}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          onMoveKey(e.key === "ArrowUp" ? -1 : 1);
        }}
      >
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />
        </svg>
      </button>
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
          <button
            type="button"
            className="round edit-stop"
            aria-label={`${place.name}のメニュー`}
            aria-haspopup="menu"
            onClick={(e) => onOpenMenu(e.currentTarget, e.timeStamp)}
          >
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
