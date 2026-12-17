import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

type Props = {
  id: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

// ダイアログ。表示している間だけ、この部品を置いて使う
// 開いたときに選んでおきたい入力欄には data-autofocus を付ける
export default function Dialog({ id, title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null); // 閉じたあとに選択を戻すボタン

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      opener.current = document.activeElement;
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    return () => {
      // 別の場所が選ばれていなければ、開く前のボタンに戻す
      if (document.activeElement === document.body && opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, []);

  // ダイアログの外側を押したら閉じる
  function closeOnOutside(e: MouseEvent<HTMLDialogElement>) {
    if (e.target !== e.currentTarget) return;
    const box = e.currentTarget.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) onClose();
  }

  return (
    // Esc キーのときは onCancel で閉じる（ブラウザが close を送らない場合があり、見えないダイアログが残ってしまうため）
    <dialog
      ref={ref}
      id={id}
      aria-labelledby={`${id}-heading`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
      onMouseDown={closeOnOutside}
    >
      <div className="dialog-head">
        <h2 id={`${id}-heading`}>{title}</h2>
        <button type="button" className="round" aria-label="閉じる" onClick={onClose}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
