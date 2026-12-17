import { NextRequest, NextResponse } from "next/server";

const TIMEOUT = 15000; // 返事を待つ時間（ミリ秒）

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = searchParams.get("lat");
  const lon = searchParams.get("lon");

  if (!lat || !lon || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) {
    return NextResponse.json({ error: "lat と lon は数字で必要です" }, { status: 400 });
  }

  // badKey：APIキーが原因の失敗。画面で出す文言を変えるために付ける
  const apiKey = process.env.OPENWEATHER_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "APIキーが設定されていません", badKey: true }, { status: 500 });
  }

  const url = new URL("https://api.openweathermap.org/data/2.5/forecast");
  url.search = new URLSearchParams({
    // 小数3桁（約100m）にそろえて、近い場所では取得済みの結果を使い回す
    lat: Number(lat).toFixed(3),
    lon: Number(lon).toFixed(3),
    appid: apiKey,
    lang: "ja",
    units: "metric",
  }).toString();

  try {
    const res = await fetch(url, { next: { revalidate: 600 }, signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) {
      return NextResponse.json({ error: "天気APIの取得に失敗しました", badKey: res.status === 401 }, { status: res.status });
    }
    return NextResponse.json(await res.json());
  } catch {
    // 通信できない・時間切れ（エラーの中身にはURLとキーが含まれることがあるので、外に出さない）
    return NextResponse.json({ error: "天気APIと通信できませんでした" }, { status: 502 });
  }
}
