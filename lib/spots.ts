//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
//周辺の観光地（Wikipedia 位置検索API：キー不要）
//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

import { distance } from "@/lib/distance";
import type { Trip } from "@/lib/types";

// 観光地ではない記事を除外するためのルール
const EXCLUDE_TITLE   = /(駅|警察署|消防署|郵便局|交番|学校|病院|区役所|市役所|町役場|村役場|出張所|変電所|インターチェンジ|ジャンクション|交差点)$/;
const EXCLUDE_EXTRACT = /^(株式会社|有限会社|一般社団法人|公益財団法人|公益社団法人|一般財団法人)/;
const TIMEOUT = 10000;   // 返事を待つ時間（ミリ秒）

// Wikipedia の記事1件（使う項目だけ）
type WikipediaPage = {
    pageid: number;
    title: string;
    extract?: string;
    fullurl?: string;
    thumbnail?: { source: string };
    coordinates?: { lat: number; lon: number }[];
};

// 観光地1件。distance：探した地点からの距離（メートル）
export type Spot = {
    id: number;
    title: string;
    extract: string;
    url: string;
    thumbnail: string | null;
    lat: number;
    lon: number;
    distance: number;
};

// 座標の近くの観光地を、近い順に20件まで返す。placeName と同じ名前の、すぐ近くの記事（訪問先そのもの）は除く
export async function getSpots(lat: number, lon: number, placeName: string): Promise<Spot[]>{
    const pages = await fetchWikipediaPages(lat, lon);
    return pages
        .flatMap(function(p){
            const point = p.coordinates?.[0];
            if(!point || EXCLUDE_TITLE.test(p.title) || EXCLUDE_EXTRACT.test(p.extract || "")) return [];
            return [{
                id: p.pageid, title: p.title, extract: p.extract || "", url: p.fullurl || "", thumbnail: p.thumbnail?.source || null,
                lat: point.lat, lon: point.lon, distance: distance({ lat, lon }, point)
            }];
        })
        .filter(s => !(s.title === placeName && s.distance < 500))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 20);
}

// 座標の近くにあるWikipediaの記事を取得する
// 説明文などは1回に20件までしか返らないので、続き（continue）がなくなるまで繰り返して合体させる
async function fetchWikipediaPages(lat: number, lon: number): Promise<WikipediaPage[]>{
    const params: Record<string, string> = {
        action:      "query",
        format:      "json",
        origin:      "*",                // 他サイトから呼び出すために必要
        generator:   "geosearch",        // 座標の近くにある記事を探す
        ggscoord:    lat + "|" + lon,
        ggsradius:   "3000",             // 半径（メートル、最大10000）
        ggslimit:    "50",
        prop:        "coordinates|pageimages|extracts|info",
        inprop:      "url",
        colimit:     "50",
        exintro:     "1",                // 記事の冒頭だけ
        explaintext: "1",                // HTMLではなくテキストで
        exsentences: "2",                // 2文まで
        exlimit:     "20",
        piprop:      "thumbnail",
        pithumbsize: "200",
        pilimit:     "50"
    };
    const pages: Record<number, WikipediaPage> = {};
    let next: Record<string, string> | undefined = {};
    let retries = 2;   // 混雑エラーのときに、待ってからやり直す回数
    for(let i = 0; i < 8 && next; i++){
        const res = await fetch("https://ja.wikipedia.org/w/api.php?" + new URLSearchParams({ ...params, ...next }), { signal: AbortSignal.timeout(TIMEOUT) });
        if(!res.ok) throw new Error(`観光地の取得に失敗しました（${res.status}）`);
        const data: { error?: { info: string }; query?: { pages?: Record<string, WikipediaPage> }; continue?: Record<string, string> } = await res.json();
        if(data.error){   // 混雑時などは、通信は成功でも中身がエラーになっている
            if(retries-- === 0) throw new Error(data.error.info);
            await new Promise(resolve => setTimeout(resolve, 1500));
            continue;
        }
        Object.values(data.query?.pages || {}).forEach(p => {
            pages[p.pageid] = { ...pages[p.pageid], ...p };
        });
        next = data.continue;
    }
    return Object.values(pages);
}

// 旅程に入っている観光地か（同じ名前で500m以内）
export function isSpotInTrip(trip: Trip, spot: Spot): boolean{
    return trip.places.some(p => p.name === spot.title && distance(p, spot) < 500);
}
