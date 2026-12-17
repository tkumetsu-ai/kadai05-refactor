// 天気のアイコンとイラスト。絵の中身は lib/weather-art.ts で決めた文字列だけを使う
// （dangerouslySetInnerHTML に、入力された文字や検索結果を渡さないこと）

import type { WxProp, WxScene, WxType } from "@/lib/types";
import { wxLabel } from "@/lib/weather";
import { WX_DRAW, WX_PROPS, WX_SCENE } from "@/lib/weather-art";

// 小さいアイコン。size：表示の幅（px）
export function WeatherIcon({ type, size }: { type: WxType; size: number }) {
  return (
    <svg
      className="wx-icon"
      width={size}
      height={Math.round(size * 0.92)}
      viewBox="0 0 200 184"
      role="img"
      aria-label={wxLabel(type)}
      dangerouslySetInnerHTML={{ __html: WX_DRAW[type]() }}
    />
  );
}

// 画面上部の大きいイラスト。scene：天気の絵、prop：添える持ち物
export function WeatherScene({ scene, prop }: { scene: WxScene; prop: WxProp }) {
  return <svg viewBox="0 0 400 330" aria-hidden="true" dangerouslySetInnerHTML={{ __html: WX_SCENE[scene]() + WX_PROPS[prop] }} />;
}

// プランが1つもない画面に散りばめるマーク。場所と大きさは globals.css の .mark-○○ で決める
const MARK_SCENES: WxScene[] = ["sunny", "cloudy", "rain", "snow", "thunder"];

export function WeatherMarks() {
  return (
    <>
      {MARK_SCENES.map((s) => (
        <svg key={s} className={`mark-${s}`} viewBox="90 0 310 310" dangerouslySetInnerHTML={{ __html: WX_SCENE[s]() }} />
      ))}
      <svg className="mark-umbrella" viewBox="0 140 190 190" dangerouslySetInnerHTML={{ __html: WX_PROPS.umbrella }} />
      <svg className="mark-hat" viewBox="10 200 210 130" dangerouslySetInnerHTML={{ __html: WX_PROPS.hat }} />
    </>
  );
}
