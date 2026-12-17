"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import AddPlaceForm, { type AddPlaceHandle } from "@/components/AddPlaceForm";
import { Brand, LogoMark } from "@/components/Brand";
import FarDialog from "@/components/FarDialog";
import Hero from "@/components/Hero";
import PackList from "@/components/PackList";
import PlaceDialog from "@/components/PlaceDialog";
import Timeline from "@/components/Timeline";
import type { MapFocus } from "@/components/TripMap";
import TripMap from "@/components/TripMapLoader";
import Toast, { type ToastContent } from "@/components/Toast";
import TripsDialog, { type PendingPlace } from "@/components/TripsDialog";
import { useWeather } from "@/components/useWeather";
import { WeatherMarks } from "@/components/WeatherIcon";
import { formatDay, newId, todayString } from "@/lib/date";
import { firstTripId, loadTrips, saveTrips, tripDays } from "@/lib/storage";
import { editTrip, makePlace, nearestDay, withPlaces } from "@/lib/trips";
import type { Candidate, Trip } from "@/lib/types";

const FAR_DAYS = 14; // 既存の訪問日からこの日数以上離れた日に追加するとき、確認を出す

// 開いているダイアログ（同時に開くのは1つだけ）
type OpenDialog =
  | { type: "trips"; startWithForm: boolean; firstPlace: PendingPlace | null }
  | { type: "place"; placeId: string }
  | { type: "far"; pending: PendingPlace };

// 画面全体。選んでいる旅行・日・訪問先と、天気の結果をここでまとめて持つ
export default function TripPlanner() {
  // 旅行は localStorage にあるので、この部品はサーバーでは表示せず、ブラウザでだけ動かす
  use(browser("旅行が localStorage に保存されているため"));

  const [trips, setTrips] = useState<Trip[]>(loadTrips);
  const [tripId, setTripId] = useState<string | null>(() => firstTripId(trips));
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [pickedPlaceId, setPickedPlaceId] = useState<string | null>(null);
  const [addDate, setAddDate] = useState<string | null>(null); // 「追加する日」を手で変えたときの日付
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [toast, setToast] = useState<ToastContent | null>(null);
  const [mapOpen, setMapOpen] = useState(false); // 地図の拡大表示
  const [mapFocus, setMapFocus] = useState<MapFocus | null>(null);
  const addForm = useRef<AddPlaceHandle>(null);

  const trip = trips.find((t) => t.id === tripId);
  const { weather, retry } = useWeather(trip ? trip.places : []);

  // CSS が body のクラスを見て、プランがないときの画面に切り替える
  useEffect(() => {
    document.body.classList.toggle("no-trips", !trip);
  }, [trip]);

  const closeDialog = () => setDialog(null);
  const closeToast = useCallback(() => setToast(null), []);

  // 選んだ日や訪問先がなければ選び直す（今日以降でいちばん早い日と、その日の最初の訪問先）
  const days = trip ? tripDays(trip) : [];
  const day = pickedDay && days.includes(pickedDay) ? pickedDay : days.find((d) => d >= todayString()) || days[0];
  const place = trip?.places.find((p) => p.id === pickedPlaceId) || trip?.places.find((p) => p.date === day);

  // ＝＝＝ 保存 ＝＝＝
  // 別のタブでの変更を消さないように、保存してある最新の旅行を読み直してから変える
  function changeTrips(change: (trips: Trip[]) => Trip[]): Trip[] {
    const saved = saveTrips(change(loadTrips()));
    setTrips(saved);
    return saved;
  }
  function changeTrip(id: string, change: (trip: Trip) => Trip) {
    changeTrips((list) => list.map((t) => (t.id === id ? change(t) : t)));
  }

  // ＝＝＝ 選択 ＝＝＝
  function selectTrip(id: string | null) {
    setTripId(id);
    setPickedDay(null);
    setPickedPlaceId(null);
    setAddDate(null);
    addForm.current?.reset();
  }
  function selectDay(newDay: string) {
    setPickedDay(newDay);
    setAddDate(null);
    const first = trip?.places.find((p) => p.date === newDay);
    if (first) selectPlace(first.id);
  }
  // 訪問先を選ぶ：地図をその場所へ動かす
  function selectPlace(id: string) {
    const selected = trip?.places.find((p) => p.id === id);
    if (!selected) return;
    const newDay = selected.date;
    setPickedPlaceId(id);
    setMapFocus((prev) => ({ lat: selected.lat, lon: selected.lon, n: (prev?.n ?? 0) + 1 }));
    setPickedDay(newDay);
    if (newDay !== day) setAddDate(null);
  }

  // ＝＝＝ 旅行 ＝＝＝
  function createTrip(name: string, date: string, firstPlace: PendingPlace | null) {
    const created: Trip = { id: newId(), name, date, places: [], checked: {} };
    changeTrips((list) => [...list, created]);
    selectTrip(created.id);
    closeDialog();
    setMapOpen(false);
    if (firstPlace) {
      commitAdd(created.id, firstPlace.found, date);
      scrollTo(0, 0); // 新しいプランに切り替わったことが分かるように、上から見せる
    } else {
      // 続けて訪問先を入力できるようにする（画面が切り替わってから選ぶ）
      setTimeout(() => document.getElementById("add-query")?.focus());
    }
  }
  function saveTripEdit(id: string, name: string, date: string) {
    changeTrip(id, (t) => editTrip(t, name, date));
    selectTrip(id);
    closeDialog();
  }
  function deleteTrip(target: Trip) {
    const rest = changeTrips((list) => list.filter((t) => t.id !== target.id));
    if (target.id === tripId) selectTrip(firstTripId(rest));
    closeDialog();
    setToast({
      text: `「${target.name}」を削除しました`,
      undo: () => {
        changeTrips((list) => [...list, target]);
        selectTrip(target.id);
      },
    });
  }

  // ＝＝＝ 訪問先 ＝＝＝
  // 追加の入口。日付が離れすぎていたら、先に確認する
  function requestAdd(found: Candidate) {
    if (!trip) return;
    const date = addDate || day;
    if (nearestDay(trip, date).distance < FAR_DAYS) commitAdd(trip.id, found, date);
    else setDialog({ type: "far", pending: { found, date } });
  }
  function commitAdd(id: string, found: Candidate, date: string) {
    const added = makePlace(found, date);
    changeTrip(id, (t) => withPlaces(t, [...t.places, added]));
    setPickedDay(date);
    setPickedPlaceId(added.id);
    setAddDate(null);
    addForm.current?.reset();
    setToast({
      text: `「${added.name}」を${formatDay(date)}に追加しました`,
      undo: () => changeTrip(id, (t) => withPlaces(t, t.places.filter((p) => p.id !== added.id))),
    });
  }
  function savePlace(id: string, name: string, found: Candidate | null) {
    if (!trip) return;
    changeTrip(trip.id, (t) => ({
      ...t,
      places: t.places.map((p) => {
        if (p.id !== id) return p;
        const moved = found && { address: found.address, title: found.address, lat: found.lat, lon: found.lon };
        return { ...p, name, ...moved };
      }),
    }));
    selectPlace(id);
    closeDialog();
  }
  function deletePlace(id: string) {
    if (!trip) return;
    const tripOfPlace = trip.id;
    const index = trip.places.findIndex((p) => p.id === id);
    const target = trip.places[index];
    changeTrip(tripOfPlace, (t) => withPlaces(t, t.places.filter((p) => p.id !== id)));
    closeDialog();
    setToast({
      text: `「${target.name}」を削除しました`,
      // 元の位置に戻す
      undo: () => changeTrip(tripOfPlace, (t) => withPlaces(t, [...t.places.slice(0, index), target, ...t.places.slice(index)])),
    });
  }

  // ＝＝＝ 持ち物 ＝＝＝
  function checkItem(key: string, checked: boolean) {
    if (!trip) return;
    changeTrip(trip.id, (t) => {
      const next = { ...t.checked };
      if (checked) next[key] = true;
      else delete next[key];
      return { ...t, checked: next };
    });
  }

  const openTrips = (startWithForm: boolean, firstPlace: PendingPlace | null = null) =>
    setDialog({ type: "trips", startWithForm, firstPlace });
  const editingPlace = dialog?.type === "place" ? trip?.places.find((p) => p.id === dialog.placeId) : undefined;

  return (
    <>
      {trip ? (
        <>
          {/* 地図の拡大表示中は、後ろの画面を操作できないようにする（inert） */}
          <section className="hero" inert={mapOpen}>
            <div className="wrap">
              <header className="top">
                <Brand />
                {/* 今のプラン名。押すとプランの一覧が開く */}
                <button
                  type="button"
                  id="open-trips"
                  className="pill"
                  aria-haspopup="dialog"
                  aria-label={`旅行プランをえらぶ（今は「${trip.name}」）`}
                  onClick={() => openTrips(false)}
                >
                  <span id="trip-label">{trip.name}</span>
                  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </header>
              <Hero trip={trip} day={day} weather={weather} onSelectDay={selectDay} onRetry={retry} />
            </div>
          </section>

          <main className="wrap">
            <div className="col-main" inert={mapOpen}>
              <section id="plan" className="card" aria-label="旅程">
                <AddPlaceForm ref={addForm} date={addDate ?? day} onChangeDate={setAddDate} onAdd={requestAdd} />
                {trip.places.length > 0 && (
                  <div id="plan-tools">
                    <button type="button" id="check-map" className="pill" onClick={() => setMapOpen(true)}>
                      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 21s6-6 6-11a6 6 0 0 0-12 0c0 5 6 11 6 11z" />
                        <circle cx="12" cy="10" r="2" />
                      </svg>
                      地図を確認する
                    </button>
                  </div>
                )}
                <Timeline
                  trip={trip}
                  weather={weather}
                  selectedPlaceId={place ? place.id : null}
                  onSelectPlace={selectPlace}
                  onEditPlace={(id) => setDialog({ type: "place", placeId: id })}
                />
              </section>
            </div>
            <aside className="col-side">
              <div inert={mapOpen}>
                <PackList trip={trip} weather={weather} onCheck={checkItem} />
              </div>
              <TripMap
                trip={trip}
                open={mapOpen}
                focus={mapFocus}
                onOpenChange={setMapOpen}
                onSelectPlace={selectPlace}
                onAddPlace={requestAdd}
              />
            </aside>
          </main>
        </>
      ) : (
        <FirstTrip onCreate={() => openTrips(true)} />
      )}

      {dialog?.type === "trips" && (
        <TripsDialog
          trips={trips}
          currentTripId={tripId}
          startWithForm={dialog.startWithForm}
          firstPlace={dialog.firstPlace}
          onSelect={(id) => {
            selectTrip(id);
            closeDialog();
          }}
          onCreate={(name, date) => createTrip(name, date, dialog.firstPlace)}
          onEdit={saveTripEdit}
          onDelete={deleteTrip}
          onClose={closeDialog}
        />
      )}
      {editingPlace && (
        <PlaceDialog
          place={editingPlace}
          onSave={(name, found) => savePlace(editingPlace.id, name, found)}
          onDelete={() => deletePlace(editingPlace.id)}
          onClose={closeDialog}
        />
      )}
      {trip && dialog?.type === "far" && (
        <FarDialog
          trip={trip}
          date={dialog.pending.date}
          onAdd={() => {
            closeDialog();
            commitAdd(trip.id, dialog.pending.found, dialog.pending.date);
          }}
          onNewTrip={() => openTrips(true, dialog.pending)}
          onClose={closeDialog}
        />
      )}
      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}

// プランが1つもないときの画面
function FirstTrip({ onCreate }: { onCreate: () => void }) {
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
        <button type="button" id="create-first" className="button" onClick={onCreate}>
          旅行プランを作る
        </button>
      </div>
    </div>
  );
}
