"use client";

// 地図（Leaflet + OpenStreetMap）
// Leaflet は読み込んだ時点で window を使うので、この部品は next/dynamic の ssr: false で読み込む（components/TripMapLoader.tsx）

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fetchForecast } from "@/components/useWeather";
import { WeatherIcon } from "@/components/WeatherIcon";
import { weatherStats } from "@/lib/checklist";
import { reverseGeocode } from "@/lib/place-search";
import type { Spot } from "@/lib/spots";
import type { Candidate, ForecastData, Trip } from "@/lib/types";
import { groupByDay, visitHours, wxWorst } from "@/lib/weather";

const DEFAULT_LAT = 35.713456; // 初期表示の緯度
const DEFAULT_LON = 139.663682; // 初期表示の経度

// 選んだ訪問先へ地図を動かす指示。n は指示のたびに増やす（同じ場所を続けて選んでも動かすため）
export type MapFocus = { lat: number; lon: number; n: number };

type Props = {
  trip: Trip;
  open: boolean; // 拡大表示
  focus: MapFocus | null;
  onOpenChange: (open: boolean) => void;
  onSelectPlace: (id: string) => void;
  onAddPlace: (found: Candidate) => void;
  spots: Spot[]; // 地図に丸で出す観光地（一覧に出ている分）
  onFindSpots: (target: { lat: number; lon: number; name: string }) => void; // 「近くの観光地を見る」
  shown: boolean; // 表示されているか（スマホでは、地図の画面を選んだときだけ表示される）
};

// 地図を押したときの吹き出しの中身
type PopupState = {
  id: number;
  element: HTMLDivElement; // 吹き出しの中に置く要素（中身は React で描く）
  lat: number;
  lon: number;
  title: string | null; // 住所。調べ終わるまでは null
  weather: { data: ForecastData | null; badKey: boolean } | null;
};

export default function TripMap({ trip, open, focus, onOpenChange, onSelectPlace, onAddPlace, spots, onFindSpots, shown }: Props) {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tripLayer = useRef<L.LayerGroup | null>(null); // 訪問先のピンと順路
  const spotLayer = useRef<L.LayerGroup | null>(null); // 観光地の丸
  const popupRef = useRef<L.Popup | null>(null);
  const [popup, setPopup] = useState<PopupState | null>(null);
  // 地図の出来事から呼ぶ関数は、いつも最新のものを使う
  const onSelectRef = useRef(onSelectPlace);
  useEffect(() => {
    onSelectRef.current = onSelectPlace;
  });

  // ＝＝＝ 地図を作る（1回だけ）＝＝＝
  useEffect(() => {
    if (!mapElement.current) return;
    // 地図は毎回新しい要素に作る（片付けを後回しにしても、次の地図と場所が重ならないように）
    const container = document.createElement("div");
    container.style.height = "100%";
    container.style.borderRadius = "inherit"; // 角の丸みは #map に合わせる
    mapElement.current.append(container);
    const map = L.map(container).setView([DEFAULT_LAT, DEFAULT_LON], 10);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    tripLayer.current = L.layerGroup().addTo(map);
    spotLayer.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // 地図を押す：その地点の今日の天気を吹き出しで表示する
    let popupId = 0;
    map.on("click", async (e: L.LeafletMouseEvent) => {
      const pos = e.latlng.wrap(); // 経度を -180〜180 に収める
      const id = ++popupId;
      const element = document.createElement("div");
      popupRef.current = L.popup({ minWidth: 200 }).setLatLng(e.latlng).setContent(element).openOn(map);
      setPopup({ id, element, lat: pos.lat, lon: pos.lng, title: null, weather: null });
      const [address, forecast] = await Promise.all([reverseGeocode(pos.lat, pos.lng).catch(() => ""), fetchForecast(pos.lat, pos.lng)]);
      const title = address || `緯度${pos.lat.toFixed(3)} 経度${pos.lng.toFixed(3)}`;
      setPopup((prev) => (prev && prev.id === id ? { ...prev, title, weather: forecast } : prev));
    });
    map.on("popupclose", () => setPopup(null));

    return () => {
      // ズームのアニメーションは、始まってから0.25秒後に Leaflet が後片付けをする（地図を消しても取り消されない）
      // その前に片付けると、消えた地図を触ってエラーになるので、画面からはすぐ外し、片付けは少し待ってから行う
      map.stop();
      map.off();
      container.remove();
      setTimeout(() => map.remove(), 500);
      mapRef.current = null;
    };
  }, []);

  // 吹き出しの中身が変わったら、大きさを合わせ直す
  useEffect(() => {
    popupRef.current?.update();
  }, [popup]);

  // ＝＝＝ 訪問先のピンと順路 ＝＝＝
  // 訪問先の場所や名前が変わったときと、拡大表示や表示・非表示を切り替えたときに描き直し、全体が入るように合わせる
  // 隠れている間は地図の大きさが分からないので、表示されたときに大きさを測り直す
  const placesKey = JSON.stringify(trip.places.map((p) => [p.id, p.name, p.lat, p.lon]));
  useEffect(() => {
    const map = mapRef.current;
    const layer = tripLayer.current;
    if (!map || !layer || !shown) return;
    map.invalidateSize({ pan: false });
    const places: { id: string; name: string; lat: number; lon: number }[] = JSON.parse(placesKey).map(
      ([id, name, lat, lon]: [string, string, number, number]) => ({ id, name, lat, lon }),
    );
    layer.clearLayers();
    L.polyline(
      places.map((p) => [p.lat, p.lon]),
      { color: "#27405e", weight: 4, dashArray: "2 10" },
    ).addTo(layer);
    places.forEach((place, i) => {
      const label = document.createElement("span");
      label.textContent = place.name; // 名前は文字として入れる（HTMLとして読ませない）
      L.marker([place.lat, place.lon], {
        // 押せる範囲は44px、見た目は34px
        icon: L.divIcon({ className: "num-marker", html: `<span class="num">${i + 1}</span>`, iconSize: [44, 44] }),
        title: place.name,
      })
        .bindTooltip(label, {
          permanent: open, // 拡大表示のときは、名前をいつも出しておく
          // となり合うピンの名前が重なりにくいように、上と下に交互に出す
          direction: i % 2 ? "bottom" : "top",
          offset: [0, i % 2 ? 16 : -16],
        })
        .on("click", () => onSelectRef.current(place.id))
        .addTo(layer);
    });
    if (places.length) {
      map.fitBounds(
        places.map((p) => [p.lat, p.lon]),
        { padding: open ? [80, 60] : [40, 40], maxZoom: 14 }, // 拡大表示では、名前が端で切れないように余白を広げる
      );
    }
  }, [placesKey, open, shown]);

  // ＝＝＝ 観光地の丸 ＝＝＝
  const spotsKey = JSON.stringify(spots.map((s) => [s.title, s.lat, s.lon]));
  useEffect(() => {
    const layer = spotLayer.current;
    if (!layer) return;
    layer.clearLayers();
    (JSON.parse(spotsKey) as [string, number, number][]).forEach(([title, lat, lon]) => {
      const label = document.createElement("b");
      label.textContent = title;
      L.circleMarker([lat, lon], {
        radius: 7,
        color: "#27405e",
        weight: 2,
        fillColor: "#5fb3dc",
        fillOpacity: 1,
        bubblingMouseEvents: false,
      })
        .bindPopup(label)
        .addTo(layer);
    });
  }, [spotsKey]);

  // ＝＝＝ 選んだ訪問先へ動かす ＝＝＝
  useEffect(() => {
    if (focus) mapRef.current?.setView([focus.lat, focus.lon], 14);
  }, [focus]);

  // ＝＝＝ 拡大表示 ＝＝＝
  const opener = useRef<Element | null>(null); // 閉じたあとに選択を戻すボタン
  useEffect(() => {
    const map = mapRef.current;
    if (open) opener.current = document.activeElement;
    // CSS が body のクラスを見て、地図を画面いっぱいに広げる
    document.body.classList.toggle("map-open", open);
    map?.closePopup();
    map?.invalidateSize({ pan: false }); // 大きさが変わったことを地図に知らせる
    if (open) document.getElementById("close-map")?.focus();
    else if (opener.current instanceof HTMLElement) opener.current.focus();
    if (!open) return;
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.classList.remove("map-open");
    };
  }, [open, onOpenChange]);

  return (
    <section id="map-area" aria-label="地図" role={open ? "dialog" : undefined} aria-modal={open ? true : undefined}>
      {/* 拡大表示のときだけ出る見出し */}
      <div id="map-head">
        <h2 id="map-title">{trip.name}の地図</h2>
        <button type="button" id="close-map" className="button" onClick={() => onOpenChange(false)}>
          閉じる
        </button>
      </div>
      <div id="map-box">
        <div id="map" ref={mapElement}></div>
        <button type="button" id="expand-map" className="pill" onClick={() => onOpenChange(true)}>
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6" />
          </svg>
          大きく表示
        </button>
      </div>
      <p className="note">地図を押すと、その場所の今日の天気が見られます。</p>
      {popup &&
        createPortal(
          <PopupContent
            popup={popup}
            onAdd={(found) => {
              mapRef.current?.closePopup();
              onAddPlace(found);
            }}
            onFindSpots={(target) => {
              mapRef.current?.closePopup();
              onFindSpots(target);
            }}
          />,
          popup.element,
        )}
    </section>
  );
}

// 吹き出しの中身：住所と今日の天気、旅程に追加するボタン、近くの観光地を見るボタン
type PopupProps = {
  popup: PopupState;
  onAdd: (found: Candidate) => void;
  onFindSpots: (target: { lat: number; lon: number; name: string }) => void;
};

function PopupContent({ popup, onAdd, onFindSpots }: PopupProps) {
  const { title, weather } = popup;
  if (title === null || weather === null) return <div className="map-popup">確認しています...</div>;
  return (
    <div className="map-popup">
      <b>{title}</b>
      <PopupWeather data={weather.data} badKey={weather.badKey} />
      <button
        type="button"
        className="button"
        onClick={(e) => {
          // 押した後に吹き出しの中身が消えるので、地図には「吹き出しの外を押した」ように見えてしまう
          // クリックを地図まで届かせない（届くと、その場所で新しい吹き出しが開く）
          e.stopPropagation();
          onAdd({ name: title, address: title, lat: popup.lat, lon: popup.lon });
        }}
      >
        旅程に追加
      </button>
      <button
        type="button"
        className="pill"
        onClick={(e) => {
          e.stopPropagation(); // 「旅程に追加」と同じ理由
          onFindSpots({ lat: popup.lat, lon: popup.lon, name: title });
        }}
      >
        近くの観光地を見る
      </button>
    </div>
  );
}

function PopupWeather({ data, badKey }: { data: ForecastData | null; badKey: boolean }) {
  if (!data) return <span>{badKey ? "サーバーのAPIキーを確認してください。" : "天気を取得できませんでした。"}</span>;
  const today = Object.values(groupByDay(data))[0];
  const items = visitHours(today, data);
  const s = weatherStats(items);
  return (
    <div className="popup-weather">
      <WeatherIcon type={wxWorst(items)} size={52} />
      <span>
        今日 {s.maxTemp}°/{s.minTemp}°、雨 {s.maxPop}%
      </span>
    </div>
  );
}
