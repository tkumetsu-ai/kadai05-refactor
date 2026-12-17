import { useEffect } from "react";

const SHOW_TIME = 8000; // 出しておく時間（ミリ秒）

// undo があれば「元に戻す」ボタンを出す
export type ToastContent = { text: string; undo?: () => void };

// 画面下のお知らせ
export default function Toast({ toast, onClose }: { toast: ToastContent | null; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, SHOW_TIME);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  return (
    <div id="toast" role="status" hidden={!toast}>
      <span>{toast?.text}</span>
      {toast?.undo && (
        <button
          type="button"
          onClick={() => {
            onClose();
            toast.undo?.();
          }}
        >
          元に戻す
        </button>
      )}
    </div>
  );
}
