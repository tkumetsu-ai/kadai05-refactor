# Tour Planner（天気と持ち物がわかる旅行プランナー）

旅行の日程と行き先を登録すると、訪問日の天気予報と、天気に合わせた持ち物がわかるアプリです。
素の JavaScript で作った版（`kadai04-weather`）を、Next.js + TypeScript に移しました。移行の記録は [docs/migration-plan.md](docs/migration-plan.md) にあります。

## できること

- 旅行を作り、行き先を場所の名前・住所・地図から追加する
- 訪問日の天気を、「午後から雨。傘を忘れずにね」のような一言とイラストで見る
- 気温・体感温度・降水確率・風から作られる持ち物のチェックリストを使う
- ドラッグ＆ドロップで、行き先の順番や日にちを変える
- 行き先の近くにある観光地を探して、そのまま日程に追加する
- スマホでは、下のメニューで旅程・地図・持ち物を切り替える

## 動かし方

1. パッケージを入れる

   ```bash
   npm install
   ```

2. プロジェクトの直下に `.env.local` を作り、OpenWeather の APIキー（無料）を書く

   ```
   OPENWEATHER_API_KEY=あなたのキー
   ```

   キーはサーバーだけで使い、ブラウザには送りません。`.env.local` は `.gitignore` に入っているので、コミットされません。

3. 開発サーバーを起動して、http://localhost:3000 を開く

   ```bash
   npm run dev
   ```

本番用に確かめるときは `npm run build` のあと `npm start` を実行します。

## 公開するとき

天気は `app/api/weather/route.ts`（サーバーで動く処理）から取得するため、静的なファイルだけを置く場所（GitHub Pages など）では動きません。Vercel など、Next.js のサーバーが動く場所に置き、環境変数 `OPENWEATHER_API_KEY` を設定してください。

## 元の版との違い

- APIキーの入力画面はなくなりました。キーはサーバーの環境変数に置きます。
- 元の版のブラウザに保存した旅行は、引き継がれません（保存場所はURLごとに分かれているため）。

## ファイル構成

| フォルダ | 中身 |
|---|---|
| `app/` | ページ（`page.tsx`）、全体の枠とフォント（`layout.tsx`）、見た目（`globals.css`）、天気を取得するAPI（`api/weather/route.ts`） |
| `components/` | 画面の部品。`TripPlanner.tsx` が画面全体の状態と操作をまとめ、旅程（`Timeline`）・地図（`TripMap`）・持ち物（`PackList`）・ダイアログなどに渡す |
| `lib/` | 画面に触らない処理。型（`types.ts`）、日付、天気の判定、持ち物、一言、保存、日程の計算、場所の検索、観光地 |
| `docs/` | 移行の作業計画 |

## 使ったAPI・データ

- OpenWeather：天気予報（5日先まで）
- 国土地理院：住所の検索、緯度経度から住所への変換
- Wikipedia：場所の検索、近くの観光地
- Photon（OpenStreetMap）：場所の検索
- OpenStreetMap：地図の画像

## 使ったライブラリ

Next.js、React、TypeScript、Leaflet（地図）、SortableJS（ドラッグ＆ドロップ）
