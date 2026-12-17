# Tour Planner 移行計画

移行元：`~/Workspace/kadai04-weather`（素のJavaScript + jQuery、`js/` に20ファイル）
移行先：このプロジェクト（Next.js 16 + React 19 + TypeScript）

## 方針

- 見た目と動作は元のアプリと同じにする。新機能は移行が終わってから足す
- CSSは移してあるので、HTMLの構造・`id`・`class` は元のまま使う
- 画面に触らない関数は `lib/`、画面の部品は `components/` に置く
- 段階ごとに動く状態にして、確認してからコミットする
- jQuery は使わない。Leaflet と SortableJS は npm パッケージに置き換える

## 決めておくこと

| 項目 | この計画での前提 | 理由 |
|---|---|---|
| APIキーの入力画面 | なくす | キーは `.env.local` に置き、サーバーが使う形になったため。`api-key.js` と `#key-dialog` は移さない |
| 公開先 | Vercel など、サーバーが動く場所 | `/api/weather` はサーバーが必要で、元の GitHub Pages では動かない |
| 元のアプリに保存済みの旅行 | 自動では引き継がない | localStorage はURL（オリジン）ごとに分かれている。必要なら、書き出し・読み込みの作業を段階6に足す |

## 進み具合

| 移行元 | 移行先 | 状態 |
|---|---|---|
| `css/style.css` | `app/globals.css` | 済（同じ内容） |
| `utils.js` | `lib/date.ts` | 済 |
| `checklist.js` | `lib/checklist.ts` | 済 |
| `weather-api.js` | `lib/weather.ts`、`app/api/weather/route.ts`、`components/useWeather.ts` | 済 |
| `weather-icons.js` | `lib/weather.ts`、`lib/weather-art.ts`、`components/WeatherIcon.tsx` | 済 |
| `storage.js` | `lib/storage.ts` | 済 |
| `message.js` | `lib/message.ts` | 済 |
| `state.js`、`main.js` | `components/TripPlanner.tsx` | 済 |
| `hero.js` | `components/Hero.tsx` | 済 |
| `timeline.js` | `components/Timeline.tsx` | 済 |
| `pack.js` | `components/PackList.tsx` | 済 |
| `ui.js` | `components/Dialog.tsx`、`components/Toast.tsx`、`components/Message.tsx` | 済 |
| `trips.js` | `components/TripsDialog.tsx`、`lib/trips.ts` | 済 |
| `place-search.js` | `lib/place-search.ts` | 済 |
| `suggest.js` | `components/SuggestInput.tsx` | 済 |
| `places.js` | `components/AddPlaceForm.tsx`、`components/PlaceDialog.tsx`、`components/FarDialog.tsx` | 済 |
| `map.js` | `components/TripMap.tsx`、`components/TripMapLoader.tsx` | 済 |
| `schedule.js` | `lib/schedule.ts`、`components/Timeline.tsx`、`components/StopMenu.tsx`、`components/DateDialog.tsx` | 済 |
| `spots.js` | `lib/spots.ts`、`components/Spots.tsx`、`components/useSpots.ts` | 済 |
| `api-key.js` | なし | 移さない |

## 段階0：土台を整える

- [x] `app/layout.tsx`：`lang="ja"`、タイトルを「Tour Planner」、フォントを Zen Maru Gothic（500・700・900）にする
- [x] `app/layout.tsx`：`<body data-tab="plan">` にする。これがないと、幅800px以下で旅程・地図・持ち物がすべて隠れる
- [x] `app/page.tsx`：`.hero` と `<main className="wrap">` の枠を置く。`.hero` がないと、`main` の負の余白で中身が画面の上にはみ出す
- [x] 使わない `app/page.module.css` と `public/` の見本画像を消す

**完了の目安**：空色の部分と白い部分が、元と同じフォントで表示される

## 段階1：画面に触らない処理を移す

- [x] `lib/types.ts`：`Trip` と `ForecastData`（`list` と、`timezone`・`sunrise`・`sunset` を持つ `city`）を追加し、`Place` に `address` と `title` を足す
- [x] `lib/storage.ts`：旅行の読み込み・保存。キー名 `weather-trips` と保存形式は元のまま。古い形式の変換も移し、`id` は文字列にそろえる
- [x] `lib/weather.ts`：`groupByDay`、`visitHours`、`wxWorst`、`wxLabel`
- [x] `lib/message.ts`：一言メッセージ
- [x] `lib/schedule.ts`：`timelineDays`、並べ替え、上下の移動。画面から並びを読む `readTimeline` は使わず、データから計算する形に変える

**完了の目安**：型チェックが通り、同じ入力で元の関数と結果が一致する（`checklist.ts` と同じ確認方法）

## 段階2：見るだけの画面を作る

- [x] `TripPlanner.tsx`（`"use client"`）：旅行の一覧、選択中の旅行・日・訪問先、天気の結果をまとめて持つ
- [x] 天気の取得：`/api/weather` を呼ぶ。結果を場所ごとに持ち、切り替え後に古い結果が届いても混ざらないようにする
- [x] `route.ts`：通信エラーの処理、15秒の時間制限、座標を小数3桁にそろえる処理を足す
- [x] `WeatherIcon.tsx`：アイコンとイラスト
- [x] `Hero.tsx`、`Timeline.tsx`（表示のみ）、`PackList.tsx`（チェックの保存を含む）
- [x] プランが1つもないときの画面

確認用の旅行データは、ブラウザの開発者ツールで localStorage に入れる。

**完了の目安**：入れた旅行の一言・旅程・時間ごとの予報・持ち物が、元のアプリと同じに見える。読み込み中・取得失敗・過去の日・6日以上先の表示も確認する

## 段階3：旅行と訪問先を操作できるようにする

- [x] `Dialog.tsx`（外側を押すと閉じる）と `Toast.tsx`（元に戻す）
- [x] 旅行の作成・切り替え・編集・削除。出発日を変えたら訪問日も同じ日数だけずらす
- [x] `lib/place-search.ts`：国土地理院・Wikipedia・Photon の検索。`$.ajax` を `fetch` に変える
- [x] `SuggestInput.tsx`：入力候補。漢字変換の途中では検索しない、↑↓・Enter・Esc で操作できる
- [x] 訪問先の追加・編集・削除、14日以上離れた日に追加するときの確認

**完了の目安**：何もない状態から、旅行を作って訪問先を追加し、再読み込みしても残っている。ここで中心の機能がそろう

## 段階4：地図

- [x] `leaflet` と `@types/leaflet` を追加する
- [x] `TripMap.tsx`：番号付きのピン、順路の線、訪問先の選択との連動
- [x] 拡大表示
- [x] 地図を押したときの吹き出し（今日の天気・旅程に追加）

**完了の目安**：ピンと旅程の選択が連動し、`npm run build` が通る

## 段階5：日程の変更と観光地

- [x] `sortablejs` と `@types/sortablejs` を追加し、ドラッグで並べ替えられるようにする
- [x] 「…」メニュー（日付を変更・上へ・下へ・編集・削除）と、矢印キーでの移動。段階3では「…」を押すと編集画面が直接開くので、メニューに変える
- [x] `lib/spots.ts`、`Spots.tsx`：近くの観光地、旅程への追加、地図の丸印
- [x] 地図の吹き出しの「近くの観光地を見る」

**完了の目安**：マウス・スマホの長押し・キーボードのどれでも順番を変えられ、「元に戻す」が効く

## 段階6：仕上げと公開

- [x] スマホ用メニュー（旅程・地図・持ち物・追加）と、旅程の上の「準備する」ボタン
- [x] 元のアプリと並べて、PC幅とスマホ幅で全機能を見比べる
- [x] README を書き直す
- [ ] 公開先に `OPENWEATHER_API_KEY` を設定して公開する

**完了の目安**：公開したURLで、全機能がスマホでも動く

## つまずきやすいところ

1. **localStorage と今日の日付はブラウザ側で読む**
   サーバーで先に表示を作るとき、localStorage は使えず、日付もサーバーの時刻になる。最初の表示では読まず、ブラウザで動き始めてから読む。守らないと、エラーや表示のずれ（hydration error）になる。
2. **Leaflet はサーバーで読み込めない**
   読み込んだ時点で `window` を使う。`"use client"` のファイルから `next/dynamic` の `ssr: false` で読み込む。
3. **SortableJS と React が同じ要素を動かす**
   ドラッグが終わったら SortableJS が動かした要素を元の位置に戻し、React の state を変えて並べ直す。ドラッグ中は旅程を作り直さない。
4. **CSS が `body` の状態を見ている**
   `no-trips`・`map-open`・`dragging` のクラスと `data-tab` は `body` に付ける必要がある。state が変わったときに `useEffect` で反映する。ただし `data-tab` は `useLayoutEffect` で反映する。`useEffect` だと、地図が「表示された」と判断して大きさを測るときに、まだ隠れたまま（大きさ0）で、ピンが地図の外に出てしまう。
5. **市区町村名の表（`muni.js`）は普通の JSON ではない**
   国土地理院のスクリプトで、`window.GSI` に値を入れる。元と同じように script として読み込む。
6. **観光地の距離計算が地図に頼っている**
   `map.distance` を使っているので、段階3で作った `lib/distance.ts` に置き換える。
7. **`/api/weather` は誰でも呼べる**
   公開すると、他人の利用で OpenWeather の無料枠を使い切られる可能性がある。公開前に、呼び出し回数の制限を検討する。

## 各段階の終わりに確認すること

- `npx tsc --noEmit`、`npm run lint`、`npm run build` が通る
- ブラウザのコンソールにエラーが出ていない
- 元のアプリと同じ操作をして、同じ結果になる
