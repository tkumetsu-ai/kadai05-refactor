"use client";

import dynamic from "next/dynamic";

// 地図はブラウザでだけ読み込む（Leaflet が読み込んだ時点で window を使うため）
// 読み込み中は、同じ大きさの空の枠を出しておく
const TripMap = dynamic(() => import("@/components/TripMap"), {
  ssr: false,
  loading: () => (
    <section id="map-area" aria-label="地図">
      <div id="map-box">
        <div id="map"></div>
      </div>
    </section>
  ),
});

export default TripMap;
