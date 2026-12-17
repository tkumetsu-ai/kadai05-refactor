import { useEffect, useImperativeHandle, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type Ref } from "react";
import type { Candidate } from "@/lib/types";

const SUGGEST_DELAY = 400; // 入力が止まってから検索するまでの時間（ミリ秒）

// 親の部品から呼び出せる操作
export type SuggestHandle = {
  close: () => void;
  first: () => Candidate | null; // 今の入力に対する先頭の候補（↑↓で選んでいればそれ）
  show: (items: Candidate[]) => void; // 検索済みの候補を出す
};

type Props = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  search: (query: string) => Promise<Candidate[]>;
  onSelect: (item: Candidate) => void;
  ref?: Ref<SuggestHandle>;
} & Pick<InputHTMLAttributes<HTMLInputElement>, "aria-label" | "placeholder" | "required">;

// 下に候補を出す入力欄。className="suggest" の要素の中に置く（候補の一覧の位置の基準になる）
export default function SuggestInput({ id, value, onChange, search, onSelect, ref, ...inputProps }: Props) {
  const listId = `${id}-suggest`;
  const [items, setItems] = useState<Candidate[]>([]);
  const [note, setNote] = useState(""); // 候補の代わりに出す文言（検索中など）
  const [active, setActive] = useState(-1); // ↑↓キーで選んでいる位置

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const requestId = useRef(0); // 古い検索結果が後から表示されないようにする番号
  // 最後に出した候補。ボタンを押して一覧が閉じた後でも使えるように残しておく
  const last = useRef<{ query: string; item: Candidate } | null>(null);

  useEffect(() => {
    if (active >= 0) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function close() {
    clearTimeout(timer.current);
    requestId.current++;
    setItems([]);
    setNote("");
    setActive(-1);
  }

  function showItems(query: string, results: Candidate[]) {
    last.current = { query, item: results[0] };
    setItems(results);
    setNote("");
    setActive(-1);
  }

  function schedule(text: string) {
    close();
    last.current = null;
    const query = text.trim();
    if (query.length < 2) return;
    const requested = requestId.current;
    timer.current = setTimeout(async () => {
      setNote("候補を検索中...");
      try {
        const results = await search(query);
        if (requested !== requestId.current) return;
        if (results.length === 0) setNote("候補が見つかりませんでした");
        else showItems(query, results);
      } catch (error) {
        console.error(error);
        if (requested === requestId.current) setNote("候補を取得できませんでした");
      }
    }, SUGGEST_DELAY);
  }

  function select(item: Candidate) {
    close();
    onSelect(item);
  }

  function moveActive(index: number) {
    const next = (index + items.length) % items.length;
    last.current = { query: value.trim(), item: items[next] };
    setActive(next);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return; // 漢字変換の操作は無視する
    if (e.key === "Escape" && (items.length > 0 || note)) {
      e.preventDefault(); // ダイアログの中では、候補だけを閉じる
      close();
    }
    if (items.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveActive(active + 1);
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      moveActive(active < 0 ? items.length - 1 : active - 1);
    }
    if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      select(items[active]);
    }
  }

  useImperativeHandle(ref, () => ({
    close,
    first: () => (last.current?.query === value.trim() ? last.current.item : null),
    show: (results) => {
      close();
      inputRef.current?.focus();
      showItems(value.trim(), results);
    },
  }));

  const open = items.length > 0 || note !== "";
  return (
    <>
      <input
        {...inputProps}
        ref={inputRef}
        type="text"
        id={id}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-controls={listId}
        aria-expanded={open}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          onChange(e.target.value);
          // 漢字変換の途中では検索しない。変換が確定したら（onCompositionEnd）検索する
          if (!(e.nativeEvent as InputEvent).isComposing) schedule(e.target.value);
        }}
        onCompositionEnd={(e) => schedule(e.currentTarget.value)}
        onBlur={close}
        onKeyDown={handleKeyDown}
      />
      {/* 候補を押したときに、入力欄の選択が外れないようにする */}
      <ul ref={listRef} id={listId} className="suggest-list" role="listbox" hidden={!open} onMouseDown={(e) => e.preventDefault()}>
        {note && <li className="suggest-note">{note}</li>}
        {items.map((item, i) => (
          <li
            key={i}
            id={`${listId}-${i}`}
            role="option"
            className={i === active ? "active" : undefined}
            aria-selected={i === active}
            onClick={() => select(item)}
          >
            {item.name || item.address}
            {item.name && <small>{item.address}</small>}
          </li>
        ))}
      </ul>
    </>
  );
}
