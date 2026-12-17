import type { SpotTarget } from "@/components/useSpots";
import { isSpotInTrip, type Spot } from "@/lib/spots";
import type { Trip } from "@/lib/types";

export const SPOTS_FIRST = 3; // 観光地を最初に表示する件数

type Props = {
  trip: Trip;
  target: SpotTarget | null;
  spots: Spot[];
  loading: boolean;
  failed: boolean;
  showAll: boolean;
  onShowAll: () => void;
  onRetry: () => void;
  onAdd: (spot: Spot) => void;
};

// 周辺の観光地（ついでに寄れるところ）
export default function Spots({ trip, target, spots, loading, failed, showAll, onShowAll, onRetry, onAdd }: Props) {
  let note = "";
  if (!target) note = "行き先を追加すると、近くの観光地が出てきます。";
  else if (loading) note = `${target.name}の近くを探しています...`;
  else if (failed) note = "観光地を取得できませんでした。Wikipediaが混み合っている場合があります。 ";
  else note = spots.length ? `${target.name}の近く（Wikipediaより）` : "近くの観光地は見つかりませんでした。";

  const shown = !target || loading || failed ? [] : spots;
  return (
    <section id="nearby">
      <h2>ついでに寄れるところ</h2>
      <p id="spots-note" className="note">
        {note}
        {failed && !loading && (
          <button type="button" className="text-button" onClick={onRetry}>
            もう一度試す
          </button>
        )}
      </p>
      <ul id="spots">
        {shown.map((spot, i) => {
          const added = isSpotInTrip(trip, spot);
          return (
            <li key={spot.id} hidden={i >= SPOTS_FIRST && !showAll}>
              <details>
                <summary>
                  <b>{spot.title}</b>
                  <span>{formatDistance(spot.distance)}、くわしく</span>
                </summary>
                <div>
                  {/* Wikipedia の小さな画像をそのまま使う（next/image で変換するほどの大きさではない） */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {spot.thumbnail && <img src={spot.thumbnail} alt="" loading="lazy" />}
                  <p>{spot.extract}</p>
                  {spot.url && (
                    <a href={spot.url} target="_blank" rel="noopener">
                      Wikipediaで見る
                    </a>
                  )}
                </div>
              </details>
              <button
                type="button"
                className="round"
                disabled={added}
                aria-label={added ? `${spot.title}は追加済み` : `${spot.title}を旅程に追加`}
                onClick={() => onAdd(spot)}
              >
                {added ? "✓" : "＋"}
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length > SPOTS_FIRST && !showAll && (
        <button type="button" id="more-spots" className="pill" onClick={onShowAll}>
          もっと見る
        </button>
      )}
    </section>
  );
}

function formatDistance(meters: number): string {
  return meters < 1000 ? Math.round(meters / 10) * 10 + "m" : (meters / 1000).toFixed(1) + "km";
}
