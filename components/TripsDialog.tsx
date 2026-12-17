import { useState, type FormEvent } from "react";
import Dialog from "@/components/Dialog";
import { formatDay } from "@/lib/date";
import { tripDays } from "@/lib/storage";
import type { Candidate, Trip } from "@/lib/types";

// これから追加する場所と日付
export type PendingPlace = { found: Candidate; date: string };

type Props = {
  trips: Trip[];
  currentTripId: string | null;
  startWithForm: boolean; // 一覧を出さずに、新しく作るフォームから始める
  firstPlace: PendingPlace | null; // 新しく作った旅行に、最初に入れる場所
  onSelect: (id: string) => void;
  onCreate: (name: string, date: string) => void;
  onEdit: (id: string, name: string, date: string) => void;
  onDelete: (trip: Trip) => void;
  onClose: () => void;
};

// 旅行プランの選択・作成・編集
export default function TripsDialog(props: Props) {
  const { trips, currentTripId, startWithForm, firstPlace, onSelect, onCreate, onEdit, onDelete, onClose } = props;
  // "list"：一覧、"new"：新しく作る、旅行：その旅行を編集する
  const [view, setView] = useState<"list" | "new" | Trip>(startWithForm ? "new" : "list");

  if (view === "list") {
    return (
      <Dialog id="trips-dialog" title="旅行プランをえらぶ" onClose={onClose}>
        <div id="trip-picker">
          <ul id="trip-list">
            {trips.map((trip) => (
              <li key={trip.id} className={trip.id === currentTripId ? "selected" : undefined}>
                <button type="button" className="stop-name" onClick={() => onSelect(trip.id)}>
                  <b>{trip.name}</b>
                  <span>{tripSummary(trip)}</span>
                </button>
                <button type="button" className="text-button" aria-label={`${trip.name}を編集`} onClick={() => setView(trip)}>
                  編集
                </button>
                <button type="button" className="text-button" aria-label={`${trip.name}を削除`} onClick={() => onDelete(trip)}>
                  削除
                </button>
              </li>
            ))}
          </ul>
          <button type="button" id="new-trip" className="button" onClick={() => setView("new")}>
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            新しいプラン
          </button>
        </div>
      </Dialog>
    );
  }

  const editing = view === "new" ? null : view;
  return (
    <Dialog id="trips-dialog" title={editing ? "旅行プランの編集" : "旅行プランを作る"} onClose={onClose}>
      <TripForm
        trip={editing}
        firstPlace={firstPlace}
        onSubmit={(name, date) => (editing ? onEdit(editing.id, name, date) : onCreate(name, date))}
        onCancel={onClose}
      />
    </Dialog>
  );
}

function tripSummary(trip: Trip): string {
  const days = tripDays(trip);
  const last = days[days.length - 1];
  const range = formatDay(days[0]) + (last !== days[0] ? "〜" + formatDay(last) : "");
  return `${range}、${trip.places.length}か所`;
}

type FormProps = {
  trip: Trip | null; // null なら新しく作る
  firstPlace: PendingPlace | null;
  onSubmit: (name: string, date: string) => void;
  onCancel: () => void;
};

function TripForm({ trip, firstPlace, onSubmit, onCancel }: FormProps) {
  const [name, setName] = useState(trip ? trip.name : "");
  const [date, setDate] = useState(trip ? trip.date : firstPlace ? firstPlace.date : "");

  let note = "";
  if (firstPlace) note = `作ったプランの出発日に「${firstPlace.found.name || firstPlace.found.address}」を入れます。`;
  else if (trip) note = "出発日を変えると、訪問日も同じ日数だけずれます。";

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (name.trim() && date) onSubmit(name.trim(), date);
  }

  return (
    <form id="trip-form" onSubmit={handleSubmit}>
      <label>
        旅行の名前
        {/* autoFocus は一覧から切り替えたとき、data-autofocus はダイアログを開いたときに効く */}
        <input
          type="text"
          id="trip-name"
          placeholder="例：東京ぶらり旅"
          required
          autoFocus
          data-autofocus
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        出発日
        <input type="date" id="trip-date" required value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      {note && (
        <p id="trip-form-note" className="note">
          {note}
        </p>
      )}
      <div className="dialog-buttons">
        <button type="button" id="cancel-trip-edit" className="pill" onClick={onCancel}>
          やめる
        </button>
        <button type="submit" className="button">
          {trip ? "保存する" : "作る"}
        </button>
      </div>
    </form>
  );
}
