import { Suspense } from "react";
import { Brand } from "@/components/Brand";
import TripPlanner from "@/components/TripPlanner";

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <TripPlanner />
    </Suspense>
  );
}

// 保存した旅行を読み込むまでの間に出す画面
function Loading() {
  return (
    <section className="hero">
      <div className="wrap">
        <header className="top">
          <Brand />
        </header>
        <div className="hero-body"></div>
      </div>
    </section>
  );
}
