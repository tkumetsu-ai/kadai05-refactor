import { useState, type FormEvent } from "react";
import Dialog from "@/components/Dialog";
import type { Place } from "@/lib/types";

// 訪問先の日付を変える（その日の最後に入る）
export default function DateDialog({ place, onSave, onClose }: { place: Place; onSave: (date: string) => void; onClose: () => void }) {
  const [date, setDate] = useState(place.date);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (date) onSave(date);
  }

  return (
    <Dialog id="date-dialog" title="日付を変更" onClose={onClose}>
      <form id="date-form" onSubmit={handleSubmit}>
        <label>
          <span id="date-label">「{place.name}」に行く日</span>
          <input type="date" id="move-date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="dialog-buttons">
          <button type="submit" className="button">
            変更する
          </button>
        </div>
      </form>
    </Dialog>
  );
}
