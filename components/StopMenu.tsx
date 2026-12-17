import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from "react";

export type MenuAction = "date" | "up" | "down" | "edit" | "delete";

// 開いているメニュー。n は開くたびに増やす（同じ訪問先を続けて開いても、位置を合わせ直すため）
export type MenuState = { placeId: string; anchor: HTMLElement; canMoveUp: boolean; n: number };

const ITEMS: [MenuAction, string][] = [
  ["date", "日付を変更"],
  ["up", "上へ"],
  ["down", "下へ"],
  ["edit", "名前・住所を編集"],
  ["delete", "削除"],
];

type Props = {
  menu: MenuState | null;
  onAction: (placeId: string, action: MenuAction) => void;
  onClosed: (time: number) => void; // time：閉じたときのイベントの時刻
};

// 訪問先の「…」メニュー（popover：外側を押すと、ブラウザが閉じてくれる）
export default function StopMenu({ menu, onAction, onClosed }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // 開く：「…」のすぐ下に出す。画面の下にはみ出すときは上に出す
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !menu) return;
    if (!el.matches(":popover-open")) el.showPopover();
    const at = menu.anchor.getBoundingClientRect();
    const below = at.bottom + 4;
    const top = below + el.offsetHeight > innerHeight - 8 ? at.top - el.offsetHeight - 4 : below;
    el.style.left = Math.max(8, at.right - el.offsetWidth) + "px";
    el.style.top = Math.max(8, top) + "px";
    el.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [menu]);

  // ブラウザが閉じるとき（外側を押した・Esc）に知らせる。閉じた後の toggle は遅れて届くので、閉じる直前の beforetoggle を使う。画面を動かしたら、位置がずれるので閉じる
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onToggle = (e: Event) => {
      if ((e as ToggleEvent).newState === "closed") onClosed(e.timeStamp);
    };
    const close = () => {
      if (el.matches(":popover-open")) el.hidePopover();
    };
    el.addEventListener("beforetoggle", onToggle);
    window.addEventListener("scroll", close);
    window.addEventListener("resize", close);
    return () => {
      el.removeEventListener("beforetoggle", onToggle);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [onClosed]);

  // ↑↓キーで項目を移る
  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const next = items.indexOf(document.activeElement as HTMLButtonElement) + (e.key === "ArrowDown" ? 1 : -1);
    items[(next + items.length) % items.length]?.focus();
  }

  return (
    <div id="stop-menu" ref={ref} popover="auto" role="menu" onKeyDown={handleKeyDown}>
      {ITEMS.map(([action, label]) => (
        <button
          key={action}
          type="button"
          role="menuitem"
          disabled={action === "up" && !menu?.canMoveUp}
          onClick={() => {
            if (!menu) return;
            ref.current?.hidePopover();
            onAction(menu.placeId, action);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
