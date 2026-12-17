// 2つの地点の距離（メートル）。地球を半径6371kmの球とみなして計算する
type Point = { lat: number; lon: number };

export function distance(a: Point, b: Point): number{
    const rad = Math.PI / 180;
    const sinLat = Math.sin((b.lat - a.lat) * rad / 2);
    const sinLon = Math.sin((b.lon - a.lon) * rad / 2);
    const h = sinLat * sinLat + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * sinLon * sinLon;
    return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
