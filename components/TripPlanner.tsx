"use client";

import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { Brand, LogoMark } from "@/components/Brand";
import Hero from "@/components/Hero";
import PackList from "@/components/PackList";
import Timeline from "@/components/Timeline";
import { useWeather } from "@/components/useWeather";
import { WeatherMarks } from "@/components/WeatherIcon";
import { todayString } from "@/lib/date";
import { firstTripId, loadTrips, saveTrips, tripDays } from "@/lib/storage";
import type { Trip } from "@/lib/types";

// 画面全体。選んでいる旅行・日・訪問先と、天気の結果をここでまとめて持つ
export default function TripPlanner() {
  // 旅行は localStorage にあるので、この部品はサーバーでは表示せず、ブラウザでだけ動かす
  use(browser("旅行が localStorage に保存されているため"));

  const [trips, setTrips] = useState<Trip[]>(loadTrips);
  const [tripId] = useState<string | null>(() => firstTripId(trips));
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [pickedPlaceId, setPickedPlaceId] = useState<string | null>(null);

  const trip = trips.find((t) => t.id === tripId);
  const { weather, retry } = useWeather(trip ? trip.places : []);

  // CSS が body のクラスを見て、プランがないときの画面に切り替える
  useEffect(() => {
    document.body.classList.toggle("no-trips", !trip);
  }, [trip]);

  if (!trip) return <FirstTrip />;

  // 選んだ日や訪問先がなければ選び直す（今日以降でいちばん早い日と、その日の最初の訪問先）
  const days = tripDays(trip);
  const day = pickedDay && days.includes(pickedDay) ? pickedDay : days.find((d) => d >= todayString()) || days[0];
  const place = trip.places.find((p) => p.id === pickedPlaceId) || trip.places.find((p) => p.date === day);

  function selectDay(newDay: string) {
    setPickedDay(newDay);
    setPickedPlaceId(trip?.places.find((p) => p.date === newDay)?.id ?? null);
  }

  function selectPlace(id: string) {
    setPickedPlaceId(id);
    setPickedDay(trip?.places.find((p) => p.id === id)?.date ?? null);
  }

  // 持ち物のチェックを保存する。別のタブでの変更を消さないように、保存してある最新の旅行を書き換える
  function checkItem(key: string, checked: boolean) {
    const updated = loadTrips().map((t) => {
      if (t.id !== tripId) return t;
      const next = { ...t.checked };
      if (checked) next[key] = true;
      else delete next[key];
      return { ...t, checked: next };
    });
    setTrips(saveTrips(updated));
  }

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <header className="top">
            <Brand />
            <span id="open-trips" className="pill">
              <span id="trip-label">{trip.name}</span>
            </span>
          </header>
          <Hero trip={trip} day={day} weather={weather} onSelectDay={selectDay} onRetry={retry} />
        </div>
      </section>

      <main className="wrap">
        <div className="col-main">
          <section id="plan" className="card" aria-label="旅程">
            <Timeline trip={trip} weather={weather} selectedPlaceId={place ? place.id : null} onSelectPlace={selectPlace} />
          </section>
        </div>
        <aside className="col-side">
          <PackList trip={trip} weather={weather} onCheck={checkItem} />
        </aside>
      </main>
    </>
  );
}

// プランが1つもないときの画面
function FirstTrip() {
  return (
    <div id="first-trip">
      <div id="first-marks" aria-hidden="true">
        <WeatherMarks />
      </div>
      <div id="first-center">
        <h1 id="first-logo">
          <LogoMark />
          Tour Planner
        </h1>
        {/* 旅行を作る画面は段階3で付ける */}
        <button type="button" id="create-first" className="button" disabled>
          旅行プランを作る
        </button>
      </div>
    </div>
  );
}
