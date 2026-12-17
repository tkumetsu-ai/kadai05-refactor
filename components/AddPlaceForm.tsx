import { useImperativeHandle, useRef, useState, type FormEvent, type Ref } from "react";
import Message, { NO_MESSAGE, type FormMessage } from "@/components/Message";
import SuggestInput, { type SuggestHandle } from "@/components/SuggestInput";
import { searchAny } from "@/lib/place-search";
import type { Candidate } from "@/lib/types";

export type AddPlaceHandle = { reset: () => void };

type Props = {
  date: string;
  onChangeDate: (date: string) => void;
  onAdd: (found: Candidate) => void;
  ref?: Ref<AddPlaceHandle>;
};

// 行きたい場所を探して、旅程に追加する欄
// 追加が決まったら、親の部品が reset() を呼んで入力を消す（日付の確認でやめたときは、入力を残すため）
export default function AddPlaceForm({ date, onChangeDate, onAdd, ref }: Props) {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<FormMessage>(NO_MESSAGE);
  const [searching, setSearching] = useState(false);
  const suggest = useRef<SuggestHandle>(null);
  const searchId = useRef(0); // 探している間に入力や旅行が変わったら、結果を使わないための番号

  useImperativeHandle(ref, () => ({
    reset: () => {
      searchId.current++;
      suggest.current?.close();
      setQuery("");
      setMessage(NO_MESSAGE);
    },
  }));

  function add(found: Candidate) {
    setMessage(NO_MESSAGE);
    onAdd(found);
  }

  // 候補を選ばずに「追加」を押したとき：先頭の候補を追加する
  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = query.trim();
    if (!text) {
      document.getElementById("add-query")?.focus();
      return;
    }
    const shown = suggest.current?.first(); // すでに候補が出ていれば、それを使う
    if (shown) return add(shown);

    suggest.current?.close();
    setMessage({ text: "探しています..." });
    setSearching(true);
    const id = ++searchId.current;
    try {
      const results = await searchAny(text);
      if (id !== searchId.current) return;
      if (results.length) add(results[0]);
      else setMessage({ text: "見つかりませんでした。別の名前か、都道府県からの住所で試してください。", error: true });
    } catch (error) {
      console.error(error);
      if (id === searchId.current) setMessage({ text: "検索に失敗しました。少し待ってからもう一度試してください。", error: true });
    } finally {
      setSearching(false);
    }
  }

  return (
    <form id="add-form" onSubmit={handleSubmit}>
      <div className="suggest search">
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="6" />
          <path d="M20 20l-4.5-4.5" />
        </svg>
        <SuggestInput
          ref={suggest}
          id="add-query"
          aria-label="行きたい場所の名前か住所"
          placeholder="場所を検索"
          value={query}
          onChange={(value) => {
            searchId.current++;
            setQuery(value);
            setMessage(NO_MESSAGE); // 入力が変わったら、古い文言を消す
          }}
          search={searchAny}
          onSelect={add}
        />
        <button type="submit" className="button" disabled={searching}>
          追加
        </button>
      </div>
      <label className="add-date">
        追加する日{" "}
        <input
          type="date"
          id="add-date"
          value={date}
          onChange={(e) => {
            setMessage(NO_MESSAGE);
            onChangeDate(e.target.value);
          }}
        />
      </label>
      <Message id="add-message" message={message} />
    </form>
  );
}
