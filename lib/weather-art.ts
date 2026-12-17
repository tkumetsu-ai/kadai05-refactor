//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
//オリジナル天気アイコンとイラストの絵（SVGの中身の文字列）
//  画面に出すときは components/WeatherIcon.tsx を使う
//＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

import type { WxProp, WxScene, WxType } from "@/lib/types";

// ＝＝＝ イラストの色 ＝＝＝
const WX_COLOR = { navy: "#27405e", yellow: "#ffd55c", pale: "#ffe694", cheek: "#ffb54d", drop: "#5fb3dc", cloud: "#a9d8ec", gray: "#cfdde7", dark: "#93aabd" };

// ＝＝＝ イラストの部品（小さいアイコンも大きいイラストも、同じ部品で描く）＝＝＝
function wxFace(x: number, y: number): string{
    return `<g transform="translate(${x} ${y})">`
         + `<ellipse cx="-30" cy="11" rx="9" ry="6" fill="${WX_COLOR.cheek}" opacity=".75"/><ellipse cx="30" cy="11" rx="9" ry="6" fill="${WX_COLOR.cheek}" opacity=".75"/>`
         + `<circle cx="-18" r="4.5" fill="${WX_COLOR.navy}"/><circle cx="18" r="4.5" fill="${WX_COLOR.navy}"/>`
         + `<path d="M-8 9q8 8 16 0" fill="none" stroke="${WX_COLOR.navy}" stroke-width="4" stroke-linecap="round"/></g>`;
}
function wxCloud(transform: string, color: string, face?: boolean): string{
    return `<g transform="${transform}"><path d="M50 120a36 36 0 0 1-4-72 52 52 0 0 1 100-10 42 42 0 0 1 6 82z" fill="${color}"/>${face ? wxFace(98, 78) : ""}</g>`;
}
function wxSun(x: number, y: number, scale: number, face?: boolean): string{
    const rays = [0, 45, 90, 135, 180, 225, 270, 315]
        .map(a => `<rect x="-6" y="-84" width="12" height="20" rx="6" transform="rotate(${a})"/>`).join("");
    return `<g transform="translate(${x} ${y}) scale(${scale})" fill="${WX_COLOR.yellow}">${rays}<circle r="54"/>${face ? wxFace(0, -4) : ""}</g>`;
}
function wxMoon(x: number, y: number, scale: number, face?: boolean): string{
    return `<g transform="translate(${x} ${y}) scale(${scale})"><path d="M22 -66A68 68 0 1 0 66 26A56 56 0 0 1 22 -66z" fill="${WX_COLOR.yellow}"/>`
         + `${face ? `<g transform="translate(-22 14) scale(.8)">${wxFace(0, 0)}</g>` : ""}</g>`;
}
type Point = [x: number, y: number, scale: number];
function wxDrops(points: Point[]): string{
    return points.map(p => `<path transform="translate(${p[0]} ${p[1]}) scale(${p[2]})" d="M0 -16C7 -5 10 0 10 6a10 10 0 0 1-20 0C-10 0-7 -5 0 -16z" fill="${WX_COLOR.drop}"/>`).join("");
}
function wxFlakes(points: Point[]): string{
    return points.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="${10 * p[2]}" fill="#fff" stroke="${WX_COLOR.drop}" stroke-width="3"/>`).join("");
}
function wxBolt(x: number, y: number, scale: number): string{
    return `<path transform="translate(${x} ${y}) scale(${scale})" d="M8 -28L-18 8H-2L-10 34L20 -8H4z" fill="${WX_COLOR.yellow}" stroke="${WX_COLOR.navy}" stroke-width="3" stroke-linejoin="round"/>`;
}
function wxFog(x: number, y: number, width: number): string{
    return `<g stroke="${WX_COLOR.dark}" stroke-width="9" stroke-linecap="round"><path d="M${x} ${y}h${width}M${x + 16} ${y + 20}h${width - 32}"/></g>`;
}

// ＝＝＝ 小さいアイコン（200×184 の座標で描く）＝＝＝
export const WX_DRAW: Record<WxType, () => string> = {
    clear:       () => wxSun(100, 92, 1, true),
    clearNight:  () => wxMoon(100, 92, 1.1, true),
    partly:      () => wxSun(72, 68, 0.72) + wxCloud("translate(34 58) scale(.85)", WX_COLOR.cloud, true),
    partlyNight: () => wxMoon(72, 66, 0.75) + wxCloud("translate(34 58) scale(.85)", WX_COLOR.cloud, true),
    cloudy:      () => wxCloud("translate(0 26)", WX_COLOR.gray, true),
    fog:         () => wxCloud("translate(0 0)", WX_COLOR.gray, true) + wxFog(34, 142, 132),
    drizzle:     () => wxCloud("translate(0 0)", WX_COLOR.cloud, true) + wxDrops([[78, 150, 1.2], [122, 150, 1.2]]),
    rain:        () => wxCloud("translate(0 0)", WX_COLOR.cloud, true) + wxDrops([[60, 148, 1.5], [100, 160, 1.5], [140, 148, 1.5]]),
    heavyRain:   () => wxCloud("translate(0 0)", WX_COLOR.dark, true) + wxDrops([[40, 146, 1.5], [72, 162, 1.5], [104, 146, 1.5], [136, 162, 1.5], [164, 146, 1.5]]),
    sleet:       () => wxCloud("translate(0 0)", WX_COLOR.gray, true) + wxDrops([[62, 150, 1.5], [138, 150, 1.5]]) + wxFlakes([[100, 156, 1.2]]),
    snow:        () => wxCloud("translate(0 0)", WX_COLOR.cloud, true) + wxFlakes([[58, 142, 1.1], [100, 158, 1.1], [142, 142, 1.1]]),
    thunder:     () => wxCloud("translate(0 0)", WX_COLOR.dark, true) + wxBolt(100, 148, 1) + wxDrops([[54, 148, 1.3], [146, 148, 1.3]])
};

// ＝＝＝ 画面上部の大きいイラスト（400×330 の座標で描く）＝＝＝
// 天気に添える持ち物
export const WX_PROPS: Record<WxProp, string> = {
    umbrella: `<g transform="translate(6 150) rotate(-10 80 80)"><path d="M80 72v72a15 15 0 0 0 30 0M80 12V2" fill="none" stroke="${WX_COLOR.navy}" stroke-width="7" stroke-linecap="round"/>`
            + `<path d="M8 84a72 72 0 0 1 144 0c-13-13-35-13-48 0-13-13-35-13-48 0-13-13-35-13-48 0z" fill="${WX_COLOR.yellow}"/>`
            + `<path d="M56 84C56 50 66 24 80 12c14 12 24 38 24 72-13-13-35-13-48 0z" fill="${WX_COLOR.pale}"/></g>`,
    hat: `<g transform="translate(20 218) rotate(-8 90 50)"><ellipse cx="90" cy="76" rx="90" ry="22" fill="#fff3d1"/>`
       + `<path d="M42 74C40 20 60 4 90 4s50 16 48 70c-24 12-72 12-96 0z" fill="#fff9e6"/><path d="M41 58c28 14 70 14 98 0v17c-26 13-72 13-98 0z" fill="${WX_COLOR.drop}"/></g>`,
    scarf: `<g transform="translate(22 206) rotate(-6 70 50)"><path d="M84 30h38v76H84z" fill="${WX_COLOR.pale}"/><path d="M84 66h38v16H84z" fill="#fff"/>`
         + `<path d="M88 106v12M98 106v12M108 106v12M118 106v12" stroke="${WX_COLOR.yellow}" stroke-width="5" stroke-linecap="round"/>`
         + `<rect width="140" height="46" rx="23" fill="${WX_COLOR.yellow}"/><path d="M34 0h16v46H34zM66 0h16v46H66z" fill="#fff" opacity=".75"/></g>`,
    none: ""
};
const BIG_CLOUD = "translate(95 0) scale(1.45)";
const BIG_DROPS: Point[] = [[205, 212, 1.1], [255, 236, 1.1], [305, 208, 1.1], [350, 240, 1.1], [222, 284, .9], [290, 290, .9]];
export const WX_SCENE: Record<WxScene, () => string> = {
    sunny:   () => wxSun(230, 135, 1.55, true) + wxCloud("translate(250 165) scale(.8)", "#fff", false),
    cloudy:  () => wxSun(170, 100, 1) + wxCloud("translate(105 62) scale(1.4)", "#fff", true),
    fog:     () => wxCloud(BIG_CLOUD, "#fff", true) + `<g stroke="#fff" stroke-width="16" stroke-linecap="round"><path d="M150 214h200M184 250h150"/></g>`,
    rain:    () => wxCloud(BIG_CLOUD, "#fff", true) + wxDrops(BIG_DROPS),
    sleet:   () => wxCloud(BIG_CLOUD, "#fff", true) + wxDrops(BIG_DROPS.slice(0, 3)) + wxFlakes(BIG_DROPS.slice(3)),
    snow:    () => wxCloud(BIG_CLOUD, "#fff", true) + wxFlakes(BIG_DROPS),
    thunder: () => wxCloud(BIG_CLOUD, "#e3ebf1", true) + wxBolt(262, 226, 1.5) + wxDrops([[205, 212, 1.1], [325, 212, 1.1], [350, 262, 1], [215, 280, .9]])
};
