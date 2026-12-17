import Dialog from "@/components/Dialog";
import { formatDay } from "@/lib/date";
import { nearestDay } from "@/lib/trips";
import type { Trip } from "@/lib/types";

type Props = {
  trip: Trip;
  date: string; // 追加しようとしている日
  onAdd: () => void;
  onNewTrip: () => void;
  onClose: () => void;
};

// 離れた日付に追加しようとしたときの確認
export default function FarDialog({ trip, date, onAdd, onNewTrip, onClose }: Props) {
  const nearest = nearestDay(trip, date);
  return (
    <Dialog id="far-dialog" title="日付が離れています" onClose={onClose}>
      <p id="far-text">
        {`追加する日は${formatDay(date)}です。「${trip.name}」の${trip.places.length ? "いちばん近い予定" : "出発日"}（${formatDay(nearest.day)}）から${nearest.distance}日離れています。`}
      </p>
      <div className="dialog-buttons">
        <button type="button" id="far-add" className="pill" onClick={onAdd}>
          このプランに追加
        </button>
        <button type="button" id="far-new" className="button" onClick={onNewTrip}>
          新しいプランを作る
        </button>
      </div>
    </Dialog>
  );
}
