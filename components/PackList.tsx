import { useState } from "react";
import { buildChecklist } from "@/lib/checklist";
import { todayString } from "@/lib/date";
import type { ChecklistItem, Trip, WeatherByPlace } from "@/lib/types";

type Props = {
  trip: Trip;
  weather: WeatherByPlace;
  onCheck: (key: string, checked: boolean) => void;
  inert: boolean; // 地図の拡大表示中は操作できないようにする
};

// 持ち物チェックリスト（中身を決めるのは lib/checklist.ts）
export default function PackList({ trip, weather, onCheck, inert }: Props) {
  const [open, setOpen] = useState(false);
  const items = checklistOf(trip, weather);

  // 普段は折りたたんでおき、見出しを押すと開く（スマホの持ち物画面では、CSSでいつも開いておく）
  return (
    <section id="pack" className="card" inert={inert}>
      <h2>
        <button type="button" id="pack-toggle" aria-expanded={open} aria-controls="pack-body" onClick={() => setOpen(!open)}>
          持ち物 <span className="pack-left">{progressText(items, trip)}</span>
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h2>
      <div id="pack-body">
        <p id="pack-note" className="note">
          {noteText(trip, weather)}
        </p>
        <ul id="checklist">
          {items.map((item) => (
            <li key={item.key}>
              <label>
                <input type="checkbox" checked={!!trip.checked[item.key]} onChange={(e) => onCheck(item.key, e.target.checked)} />
                <span className="item">
                  {item.label}
                  <PlaceNames item={item} total={trip.places.length} />
                </span>
                {item.badge && <span className="badge">{item.badge}</span>}
              </label>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// 一部の訪問先だけで必要なものには、場所の名前を添える
function PlaceNames({ item, total }: { item: ChecklistItem; total: number }) {
  if (item.places.length === 0 || item.places.length >= total) return null;
  const more = item.places.length > 2 ? `ほか${item.places.length - 2}か所` : "";
  return <small>{item.places.slice(0, 2).join("、") + more}</small>;
}

export function checklistOf(trip: Trip, weather: WeatherByPlace): ChecklistItem[] {
  if (trip.places.length === 0) return [];
  return buildChecklist(trip.places.map((place) => ({ place, visitItems: weather[place.id]?.visitItems ?? null })));
}

// 「あと3つ」「準備OK！」。持ち物がなければ空
export function progressText(items: ChecklistItem[], trip: Trip): string {
  if (items.length === 0) return "";
  const left = items.filter((item) => !trip.checked[item.key]).length;
  return left === 0 ? "準備OK！" : `あと${left}つ`;
}

// 予報がない訪問先は、リストに反映できていないことを知らせる
function noteText(trip: Trip, weather: WeatherByPlace): string {
  if (trip.places.length === 0) return "行き先を追加すると、天気にあわせた持ち物が出てきます。";
  const missing = trip.places.filter((p) => weather[p.id] && !weather[p.id]?.visitItems && p.date >= todayString());
  return missing.length ? `${missing.map((p) => p.name).join("、")}の天気は、まだ入っていません。` : "";
}
