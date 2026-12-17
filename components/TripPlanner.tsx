"use client";

import { use, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { reverseGeocode } from "@/lib/place-search";
import AddPlaceForm, { type AddPlaceHandle } from "@/components/AddPlaceForm";
import { Brand, LogoMark } from "@/components/Brand";
import FarDialog from "@/components/FarDialog";
import Hero from "@/components/Hero";
import PackList, { checklistOf, progressText } from "@/components/PackList";
import PlaceDialog from "@/components/PlaceDialog";
import DateDialog from "@/components/DateDialog";
import Spots, { SPOTS_FIRST } from "@/components/Spots";
import Timeline, { type StopFocus } from "@/components/Timeline";
import type { MapFocus } from "@/components/TripMap";
import TripMap from "@/components/TripMapLoader";
import Toast, { type ToastContent } from "@/components/Toast";
import TripsDialog, { type PendingPlace } from "@/components/TripsDialog";
import { useSpots, type SpotTarget } from "@/components/useSpots";
import { useWeather } from "@/components/useWeather";
import { WeatherMarks } from "@/components/WeatherIcon";
import { formatDay, newId, todayString } from "@/lib/date";
import { applySchedule, moveToDate, savedOrder, type ScheduleItem } from "@/lib/schedule";
import { isSpotInTrip, type Spot } from "@/lib/spots";
import { firstTripId, loadTrips, saveTrips, tripDays } from "@/lib/storage";
import { editTrip, makePlace, nearestDay, withPlaces } from "@/lib/trips";
import type { Candidate, Trip } from "@/lib/types";

const FAR_DAYS = 14; // 既存の訪問日からこの日数以上離れた日に追加するとき、確認を出す

// 開いているダイアログ（同時に開くのは1つだけ）
type OpenDialog =
  | { type: "trips"; startWithForm: boolean; firstPlace: PendingPlace | null }
  | { type: "place"; placeId: string }
  | { type: "date"; placeId: string }
  | { type: "far"; pending: PendingPlace; keepSpots: boolean };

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
  const [stopFocus, setStopFocus] = useState<StopFocus | null>(null);
  const [spotsAt, setSpotsAt] = useState<SpotTarget | null>(null); // 地図で選んだ「近くの観光地を見る」場所
  const [allSpots, setAllSpots] = useState(false); // 「もっと見る」を押した
  const [tab, setTab] = useState<Tab>("plan"); // スマホで表示している画面
  const [isNarrow, setIsNarrow] = useState(() => narrowQuery().matches); // スマホの幅か

  // CSS が body の data-tab を見て、スマホで表示する画面を切り替える
  // 地図の部品が「表示されたので大きさを測り直す」より先に切り替えるため、useLayoutEffect を使う
  // （useEffect では子の部品の処理が先に動き、地図は隠れたまま大きさ0で測ってしまう）
  useLayoutEffect(() => {
    document.body.dataset.tab = tab;
  }, [tab]);
  useEffect(() => {
    const query = narrowQuery();
    const update = () => setIsNarrow(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const addForm = useRef<AddPlaceHandle>(null);

  const trip = trips.find((t) => t.id === tripId);
  const { weather, retry } = useWeather(trip ? trip.places : []);
  // 「元に戻す」などで後から呼ばれる関数が、その時点で選んでいる旅行を知るため
  const currentTripId = useRef(tripId);
  useEffect(() => {
    currentTripId.current = tripId;
  });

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

  // 周辺の観光地：地図で選んだ場所か、選んでいる訪問先の近く
  const spotTarget = spotsAt ?? (place ? { lat: place.lat, lon: place.lon, name: place.name } : null);
  const spots = useSpots(spotTarget);
  const shownSpots = spots.loading || spots.failed ? [] : allSpots ? spots.spots : spots.spots.slice(0, SPOTS_FIRST);
  function changeSpotTarget(target: SpotTarget | null) {
    setSpotsAt(target);
    setAllSpots(false);
  }

  // ＝＝＝ スマホの画面切り替え ＝＝＝
  function showTab(name: Tab | "add") {
    if (name === "add") {
      // 「追加」は画面の切り替えではなく、旅程の検索欄を選ぶ操作
      setTab("plan");
      setTimeout(() => {
        const input = document.getElementById("add-query");
        input?.focus();
        input?.scrollIntoView({ block: "center" });
      });
      return;
    }
    setTab(name);
    setTimeout(() => document.querySelector("main")?.scrollIntoView({ block: "start" }));
  }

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
    changeSpotTarget(null);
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
    changeSpotTarget(null);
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
    setTab("plan");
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
  // 追加の入口（検索・地図・周辺の観光地のすべてで使う）。日付が離れすぎていたら、先に確認する
  // keepSpots：周辺の観光地の一覧を残す（一覧から続けて追加できるように、選んでいる訪問先を変えない）
  function requestAdd(found: Candidate, keepSpots = false) {
    if (!trip) return;
    const date = addDate || day;
    if (nearestDay(trip, date).distance < FAR_DAYS) commitAdd(trip.id, found, date, keepSpots);
    else setDialog({ type: "far", pending: { found, date }, keepSpots });
  }
  function commitAdd(id: string, found: Candidate, date: string, keepSpots = false) {
    const added = makePlace(found, date);
    changeTrip(id, (t) => withPlaces(t, [...t.places, added]));
    setPickedDay(date);
    setAddDate(null);
    if (!keepSpots) {
      changeSpotTarget(null);
      setPickedPlaceId(added.id);
      addForm.current?.reset();
    }
    setToast({
      text: `「${added.name}」を${formatDay(date)}に追加しました`,
      undo: () => changeTrip(id, (t) => withPlaces(t, t.places.filter((p) => p.id !== added.id))),
    });
  }
  // 観光地を旅程に追加する（住所を調べてから）
  async function addSpot(spot: Spot) {
    const tripOfSpot = tripId;
    const address = (await reverseGeocode(spot.lat, spot.lon).catch(() => "")) || "住所不明（地図の位置で登録）";
    // 待っている間に、別の旅行へ切り替えた・削除した・追加した
    const latest = loadTrips().find((t) => t.id === tripOfSpot);
    if (!latest || tripOfSpot !== currentTripId.current || isSpotInTrip(latest, spot)) return;
    requestAdd({ name: spot.title, address, lat: spot.lat, lon: spot.lon }, true);
  }

  // ＝＝＝ 日程の変更 ＝＝＝
  // 並びを保存して、動かした訪問先を選ぶ。「元に戻す」で前の並びに戻せる
  function changeSchedule(order: ScheduleItem[], placeId: string, part: StopFocus["part"]) {
    if (!trip) return;
    const tripOfPlace = trip.id;
    const before = savedOrder(trip);
    const moved = trip.places.find((p) => p.id === placeId);
    const newDate = order.find((o) => o.id === placeId)?.date;
    if (!moved || !newDate || JSON.stringify(before) === JSON.stringify(order)) return;
    changeTrip(tripOfPlace, (t) => applySchedule(t, order));
    if (placeId !== place?.id) changeSpotTarget(null);
    setPickedPlaceId(placeId);
    setPickedDay(newDate);
    setAddDate(null);
    setStopFocus((prev) => ({ placeId, part, n: (prev?.n ?? 0) + 1 }));
    setToast({
      text: moved.date === newDate ? `「${moved.name}」の順番を変えました` : `「${moved.name}」を${formatDay(newDate)}に移しました`,
      undo: () => {
        changeTrip(tripOfPlace, (t) => applySchedule(t, before));
        if (tripOfPlace === currentTripId.current) setPickedDay(moved.date);
      },
    });
  }
  function changeDate(placeId: string, date: string) {
    closeDialog();
    if (!trip) return;
    const order = moveToDate(trip, placeId, date);
    if (order) changeSchedule(order, placeId, ".edit-stop");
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
  const packItems = trip ? checklistOf(trip, weather) : [];
  const editingPlace = dialog?.type === "place" ? trip?.places.find((p) => p.id === dialog.placeId) : undefined;
  const datePlace = dialog?.type === "date" ? trip?.places.find((p) => p.id === dialog.placeId) : undefined;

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
                {packItems.length > 0 && (
                  <button type="button" id="pack-banner" onClick={() => showTab("pack")}>
                    <span>
                      <b>持ち物</b> <span className="pack-left">{progressText(packItems, trip)}</span>
                    </span>
                    <span className="button">準備する</span>
                  </button>
                )}
                {trip.places.length > 0 && (
                  <div id="plan-tools">
                    <button type="button" id="check-map" className="pill" onClick={() => setMapOpen(true)}>
                      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 21s6-6 6-11a6 6 0 0 0-12 0c0 5 6 11 6 11z" />
                        <circle cx="12" cy="10" r="2" />
                      </svg>
                      地図を確認する
                    </button>
                    <p id="drag-hint" className="note">
                      {matchMedia("(pointer: coarse)").matches
                        ? "長押ししてから動かすと、順番や日にちを変えられます。"
                        : "ドラッグすると、順番や日にちを変えられます。"}
                    </p>
                  </div>
                )}
                <Timeline
                  trip={trip}
                  weather={weather}
                  selectedPlaceId={place ? place.id : null}
                  focus={stopFocus}
                  onSelectPlace={selectPlace}
                  onMove={changeSchedule}
                  onMenuAction={(id, action) => {
                    if (action === "delete") deletePlace(id);
                    else setDialog({ type: action === "date" ? "date" : "place", placeId: id });
                  }}
                />
              </section>
              <Spots
                trip={trip}
                target={spotTarget}
                spots={spots.spots}
                loading={spots.loading}
                failed={spots.failed}
                showAll={allSpots}
                onShowAll={() => setAllSpots(true)}
                onRetry={spots.retry}
                onAdd={addSpot}
              />
            </div>
            <aside className="col-side">
              <PackList trip={trip} weather={weather} onCheck={checkItem} inert={mapOpen} />
              <TripMap
                trip={trip}
                open={mapOpen}
                focus={mapFocus}
                onOpenChange={setMapOpen}
                onSelectPlace={selectPlace}
                onAddPlace={(found) => requestAdd(found)}
                spots={shownSpots}
                shown={!isNarrow || tab === "map"}
                onFindSpots={(target) => {
                  setMapOpen(false);
                  setTab("plan");
                  changeSpotTarget(target);
                  document.getElementById("nearby")?.scrollIntoView({ block: "start" });
                }}
              />
            </aside>
          </main>

          {/* スマホ用メニュー */}
          <nav id="tabs" aria-label="メニュー" inert={mapOpen}>
            {TABS.map(([name, label, icon]) => (
              <button
                key={name}
                type="button"
                className={name === "add" ? "tab-add" : undefined}
                aria-current={name === tab ? "page" : undefined}
                onClick={() => showTab(name)}
              >
                <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon }} />
                {label}
              </button>
            ))}
          </nav>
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
      {datePlace && <DateDialog place={datePlace} onSave={(date) => changeDate(datePlace.id, date)} onClose={closeDialog} />}
      {trip && dialog?.type === "far" && (
        <FarDialog
          trip={trip}
          date={dialog.pending.date}
          onAdd={() => {
            closeDialog();
            commitAdd(trip.id, dialog.pending.found, dialog.pending.date, dialog.keepSpots);
          }}
          onNewTrip={() => openTrips(true, dialog.pending)}
          onClose={closeDialog}
        />
      )}
      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}

// スマホで表示する画面
type Tab = "plan" | "map" | "pack";

// スマホ用メニューのボタン：[画面, 文字, アイコンの絵]
const TABS: [Tab | "add", string, string][] = [
  ["plan", "旅程", '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>'],
  ["map", "地図", '<path d="M12 21s6-6 6-11a6 6 0 0 0-12 0c0 5 6 11 6 11z"/><circle cx="12" cy="10" r="2"/>'],
  ["pack", "持ち物", '<path d="M5 8h14v12H5zM9 8V5h6v3"/>'],
  ["add", "追加", '<path d="M12 5v14M5 12h14"/>'],
];

// スマホの幅（globals.css の @media (max-width: 800px) と同じ）
function narrowQuery(): MediaQueryList {
  return matchMedia("(max-width: 800px)");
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
