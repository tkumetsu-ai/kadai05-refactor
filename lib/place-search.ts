//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
//場所・住所の検索（ブラウザから直接呼び出す）
//  使っているAPI（すべてキー不要）
//   ・国土地理院 住所検索       … 住所の一部 → 住所の候補
//   ・国土地理院 逆ジオコーダ   … 緯度経度 → 住所
//   ・Wikipedia / Photon(OpenStreetMap) … 場所の名前 → 緯度経度
//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

import { distance } from "@/lib/distance";
import type { Candidate } from "@/lib/types";

const SUGGEST_MAX = 8;     // 候補の最大数
const TIMEOUT = 10000;     // 返事を待つ時間（ミリ秒）

async function getJson<T>(url: string, params: Record<string, string | number> | URLSearchParams): Promise<T>{
    const query = params instanceof URLSearchParams
        ? params
        : new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
    const res = await fetch(`${url}?${query}`, { signal: AbortSignal.timeout(TIMEOUT) });
    if(!res.ok) throw new Error(`検索に失敗しました（${res.status}）`);
    return res.json();
}

//＝＝＝ 緯度経度 → 住所 ＝＝＝
// 市区町村コード → 市区町村名 の表（国土地理院）。最初に必要になったときに1回だけ読み込む
// 中身はJSONではなく、window.GSI.MUNI_ARRAY に値を入れるスクリプトになっている
type MuniTable = Record<string, string>;
declare global {
    interface Window { GSI?: { MUNI_ARRAY?: MuniTable } }
}

let muniPromise: Promise<MuniTable> | null = null;
function loadMuniTable(): Promise<MuniTable>{
    if(!muniPromise){
        muniPromise = loadMuniScript().catch(function(error){
            muniPromise = null;   // 失敗したら次回もう一度読み込む
            throw error;
        });
    }
    return muniPromise;
}
function loadMuniScript(): Promise<MuniTable>{
    return new Promise(function(resolve, reject){
        window.GSI = window.GSI || {};
        const script = document.createElement("script");
        const timer = setTimeout(() => reject(new Error("市区町村の表の読み込みが時間切れになりました")), TIMEOUT);
        script.src = "https://maps.gsi.go.jp/js/muni.js";
        script.onload = function(){
            clearTimeout(timer);
            const table = window.GSI?.MUNI_ARRAY;
            if(table) resolve(table);
            else reject(new Error("市区町村の表の形が想定と違います"));
        };
        script.onerror = function(){
            clearTimeout(timer);
            reject(new Error("市区町村の表を読み込めませんでした"));
        };
        document.head.append(script);
    });
}
// "13106" → "東京都台東区"（表の中身は '13,東京都,13106,台東区' の形）
async function muniName(code: string): Promise<string>{
    const row = (await loadMuniTable())[String(Number(code))];
    if(!row) return "";
    const cols = row.split(",");
    return cols[1] + cols[3].replace(/\s/g, "");
}

const addressCache: Record<string, string> = {};   // 同じ地点を何度も問い合わせないための記録
export async function reverseGeocode(lat: number, lon: number): Promise<string>{
    const cacheKey = lat + "," + lon;
    if(!addressCache[cacheKey]){
        const data = await getJson<{ results?: { muniCd: string; lv01Nm: string } }>(
            "https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress", { lat: lat, lon: lon });
        if(!data.results) return "";   // 海の上や海外など
        const town = /^[－−-]?$/.test(data.results.lv01Nm) ? "" : data.results.lv01Nm;
        addressCache[cacheKey] = (await muniName(data.results.muniCd)) + town;
    }
    return addressCache[cacheKey];
}

//＝＝＝ 住所の一部 → 住所の候補 ＝＝＝
type GsiAddress = {
    geometry: { coordinates: [lon: number, lat: number] };
    properties: { title: string; addressCode?: string };
};
// facility：「浅草寺病院」のような施設名。番地や町名ではないので区別しておく
type AddressCandidate = Candidate & { facility: boolean };

export async function searchAddresses(query: string): Promise<AddressCandidate[]>{
    const list = await getJson<GsiAddress[]>("https://msearch.gsi.go.jp/address-search/AddressSearch", { q: query });
    // 関係のうすい結果も混ざるので、入力した文字（番地の数字より前）を含むものに絞る
    const base = query.replace(/[0-9０-９].*$/, "").replace(/\s/g, "");
    let hits = list.filter(x => x.properties.title.includes(base));
    if(hits.length === 0) hits = list.length <= 5 ? list : [];

    const results: AddressCandidate[] = [];
    for(const x of hits){
        if(results.length >= SUGGEST_MAX) break;
        const code = x.properties.addressCode;
        let address = x.properties.title;
        // 「東浅草一丁目」のように市区町村が省かれている結果には、頭に補う
        if(code) address = (await muniName(code).catch(() => "")) + address;
        if(results.some(r => r.address === address)) continue;
        const facility = !!code && !/(丁目|番|号|番地)$/.test(address);
        const [lon, lat] = x.geometry.coordinates;
        results.push({ name: "", address: address, facility: facility, lat: lat, lon: lon });
    }
    return results;
}

//＝＝＝ 場所の名前 → 場所の候補（住所つき）＝＝＝
type NamedPoint = { name: string; lat: number; lon: number };

// ★ 候補に出す種類は、ここの言葉で調整できます（どれも、説明文や記事名の「終わり」と比べる）
// 出さないもの：出来事・人物・会社・作品など
const NOT_PLACE = /(事件|事故|災害|震災|地震|火災|噴火|戦争|戦い|合戦|紛争|暴動|テロ|裁判|大会|選手権|人物|俳優|女優|歌手|選手|政治家|作家|実業家|企業|会社|メーカー|事業者|放送局|テレビ局|ラジオ局|新聞社|銀行|団体|組織|地下鉄|路線|番組|漫画|アニメ|映画|楽曲|小説)$/;
const EVENT_TITLE = /(事件|事故|災害|震災|地震|火災|暴動|テロ)$/;
// 種別が分からないときに、場所とみなすもの
const PLACE_WORDS = /(駅|空港|港|寺|寺院|神社|大社|神宮|教会|聖堂|城|城跡|宮殿|御所|内裏|庭園|公園|広場|遊園地|テーマパーク|動物園|水族館|植物園|博物館|美術館|資料館|記念館|文学館|科学館|図書館|劇場|演芸場|寄席|ホール|映画館|競技場|球場|ドーム|スタジアム|アリーナ|体育館|施設|建物|建築物|ビル|タワー|塔|百貨店|デパート|ショッピングセンター|ショッピングモール|商店街|市場|店|店舗|ホテル|旅館|温泉|温泉地|温泉街|銭湯|スキー場|キャンプ場|牧場|大学|学校|校|病院|橋|通り|坂|山|峠|滝|湖|池|沼|川|河川|海岸|海水浴場|砂丘|岬|島|渓谷|湿原|洞窟|鍾乳洞|古墳|遺跡|史跡|旧跡|名勝|跡|跡地|街|町|村|市|区|地区|地域|地名|町名|繁華街|都市|集落|交差点)$/;
// Wikipediaの座標についている種別のうち、場所とみなすもの
const PLACE_TYPES = ["railwaystation", "airport", "landmark", "edu", "city", "adm1st", "adm2nd", "adm3rd", "mountain", "waterbody", "isle", "forest", "pass", "river"];

function isPlaceArticle(title: string, type: string | undefined, description: string | undefined): boolean{
    const clean = (text = "") => text.replace(/\s*[(（][^()（）]*[)）]\s*$/, "").replace(/。$/, "");
    const name = clean(title), about = clean(description);
    if(type === "event" || EVENT_TITLE.test(name) || NOT_PLACE.test(about)) return false;
    return PLACE_TYPES.includes(type || "") || PLACE_WORDS.test(about || name);
}

type WikipediaPage = {
    title: string;
    index: number;
    description?: string;
    coordinates?: { lat: number; lon: number; type?: string }[];
};

async function searchWikipediaPlaces(query: string): Promise<NamedPoint[]>{
    const data = await getJson<{ error?: { info: string }; query?: { pages?: Record<string, WikipediaPage> } }>("https://ja.wikipedia.org/w/api.php", {
        action: "query", format: "json", origin: "*", redirects: 1,
        generator: "prefixsearch", gpssearch: query, gpslimit: 30,
        prop: "coordinates|description", coprop: "type", colimit: 50
    });
    if(data.error) throw new Error(data.error.info);
    return Object.values(data.query?.pages || {})
        .sort((a, b) => a.index - b.index)
        .flatMap(function(p){
            const point = p.coordinates?.[0];
            if(!point || !isPlaceArticle(p.title, point.type, p.description)) return [];
            return [{ name: p.title, lat: point.lat, lon: point.lon }];
        });
}

// OpenStreetMapの種別のうち、候補に出すもの（true はその分類のすべて）
const OSM_PLACES: Record<string, string[] | true> = {
    railway:  ["station", "halt"],
    aeroway:  ["aerodrome", "terminal"],
    place:    ["province", "city", "town", "village", "suburb", "quarter", "island"],
    amenity:  ["place_of_worship", "restaurant", "cafe", "bar", "pub", "fast_food", "food_court", "theatre", "cinema", "arts_centre",
               "community_centre", "conference_centre", "exhibition_centre", "events_venue", "library", "planetarium", "marketplace",
               "public_bath", "townhall", "university", "college", "school", "hospital", "ferry_terminal", "bus_station"],
    natural:  ["peak", "volcano", "beach", "hot_spring", "cave_entrance"],
    man_made: ["tower", "lighthouse", "bridge", "observatory"],
    tourism: true, leisure: true, historic: true, shop: true, building: true
};
type OsmProperties = { name?: string; osm_key: string; osm_value: string };

function isOsmPlace(p: OsmProperties): boolean{
    const values = OSM_PLACES[p.osm_key];
    return values === true || (Array.isArray(values) && values.includes(p.osm_value));
}

async function searchPhotonPlaces(query: string): Promise<NamedPoint[]>{
    // 道路・バス停などは検索の時点で除く（"!" は除外の意味）。bbox は日本の範囲
    // lang: "default" は現地語の名前。指定しないと、英語設定のブラウザでは "Asakusa" のように返ってくる
    const exclude = ["highway", "information", "public_transport", "waterway", "railway:stop", "railway:rail", "building:train_station", "amenity:bicycle_rental", "amenity:parking"];
    const params = new URLSearchParams({ q: query, limit: "20", bbox: "122,24,146,46", lang: "default" });
    exclude.forEach(tag => params.append("osm_tag", "!" + tag));
    const data = await getJson<{ features: { properties: OsmProperties; geometry: { coordinates: [lon: number, lat: number] } }[] }>(
        "https://photon.komoot.io/api/", params);
    return data.features.flatMap(function(f){
        const name = f.properties.name;
        if(!name || !isOsmPlace(f.properties)) return [];
        // 駅は「浅草」のように駅名だけで登録されているので、「駅」をつけて町の名前と区別する
        const station = f.properties.osm_key === "railway" && !/駅$/.test(name);
        const [lon, lat] = f.geometry.coordinates;
        return [{ name: name + (station ? "駅" : ""), lat: lat, lon: lon }];
    }).filter(p => p.name.includes(query));
}

const IS_ADDRESS = /^(東京都|北海道|京都府|大阪府|.{2,3}県).*[市区町村]/;

// 入力と名前が同じ場所と、「駅」をつけると同じになる場所を、1件ずつ選ぶ（先頭に出すため）
// 全部を先頭にすると、各地の同じ名前の場所だけで候補が埋まってしまう
function leadPlaces<T extends NamedPoint>(places: T[], query: string): T[]{
    return [places.find(p => p.name === query), places.find(p => p.name === query + "駅")].filter(p => p !== undefined);
}

// 成功したものだけを取り出す。すべて失敗していたら、最初のエラーを投げる
function fulfilled<T>(results: PromiseSettledResult<T>[]): T[]{
    const values = results.filter(r => r.status === "fulfilled").map(r => r.value);
    if(values.length === 0 && results[0]?.status === "rejected") throw results[0].reason;
    return values;
}

async function searchPlaces(query: string): Promise<Candidate[]>{
    // 片方が失敗しても、もう片方の結果を使う
    const found = fulfilled(await Promise.allSettled([searchWikipediaPlaces(query), searchPhotonPlaces(query)])).flat();

    const places: NamedPoint[] = [];
    found.forEach(function(p){
        // 「清水寺 (長崎市)」→「清水寺」。同じ名前で500m以内なら同じ場所とみなす
        const name = p.name.replace(/ \(.+\)$/, "");
        const same = places.some(q => q.name === name && distance(q, p) < 500);
        if(!same) places.push({ ...p, name: name });
    });
    const lead = leadPlaces(places, query);
    const top = [...lead, ...places.filter(p => !lead.includes(p))].slice(0, SUGGEST_MAX);
    // 住所の取得に失敗しても、候補は残す（消すと、同じ名前の別の場所が先頭に繰り上がってしまう）
    const candidates = await Promise.all(top.map(async function(p){
        const getAddress = () => reverseGeocode(p.lat, p.lon);
        return { ...p, address: await getAddress().catch(getAddress).catch(() => "住所不明（地図の位置で登録）") };
    }));
    return candidates.filter(p => p.address);
}

//＝＝＝ 名前でも住所でも探せる検索（旅程に追加する欄で使う）＝＝＝
//  「追加」を押すと先頭の候補が入るので、いちばん近いものを先頭にする
export async function searchAny(query: string): Promise<Candidate[]>{
    const [placeResult, addressResult] = await Promise.allSettled([searchPlaces(query), searchAddresses(query)]);
    if(placeResult.status === "rejected" && addressResult.status === "rejected") throw placeResult.reason;
    const places = placeResult.status === "fulfilled" ? placeResult.value : [];
    // 住所検索の結果には交番や湾の名前も混ざるので、住所の形をしたものだけにする
    const addresses = (addressResult.status === "fulfilled" ? addressResult.value : [])
        .filter(a => !a.facility && IS_ADDRESS.test(a.address) && !/(交番|駐在所|警察署|郵便局)$/.test(a.address));
    const exact  = leadPlaces(places, query);
    const others = places.filter(p => !exact.includes(p));
    // 住所らしい文字が入っていたら、住所の候補を先に出す（「京都駅」のように名前が一致するものは、それより先）
    const looksLikeAddress = /[都道府県市区町村]|[0-9０-９]/.test(query);
    return looksLikeAddress
        ? [...exact, ...addresses.slice(0, 5), ...others].slice(0, SUGGEST_MAX)
        : [...[...exact, ...others].slice(0, 5), ...addresses].slice(0, SUGGEST_MAX);
}
