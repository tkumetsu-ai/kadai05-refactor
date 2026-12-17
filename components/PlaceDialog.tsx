import { useEffect, useRef, useState, type FormEvent } from "react";
import Dialog from "@/components/Dialog";
import Message, { NO_MESSAGE, type FormMessage } from "@/components/Message";
import SuggestInput, { type SuggestHandle } from "@/components/SuggestInput";
import { searchAddresses } from "@/lib/place-search";
import type { Candidate, Place } from "@/lib/types";

type Props = {
  place: Place;
  onSave: (name: string, found: Candidate | null) => void; // found：住所が変わったときの、新しい場所
  onDelete: () => void;
  onClose: () => void;
};

// 訪問先の編集
export default function PlaceDialog({ place, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(place.name);
  const [address, setAddress] = useState(place.title);
  const [picked, setPicked] = useState<Candidate | null>(null); // 候補から選んだ住所（正確な緯度経度を持っている）
  const [message, setMessage] = useState<FormMessage>(NO_MESSAGE);
  const [searching, setSearching] = useState(false);
  const suggest = useRef<SuggestHandle>(null);

  const isOpen = useRef(false); // 住所を探している間に閉じたら、保存しないようにする
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newName = name.trim();
    const newAddress = address.trim();
    if (!newName || !newAddress) return;

    if (newAddress === place.title) return onSave(newName, null); // 住所が変わったときだけ、場所を探し直す
    if (picked?.address === newAddress) return onSave(newName, picked);
    setSearching(true);
    const found = await findAddress(newAddress);
    setSearching(false);
    if (found && isOpen.current) onSave(newName, found);
  }

  // 手で入力された住所の場所を探す。1つに決まらなければ、文言や候補を出して null を返す
  async function findAddress(text: string): Promise<Candidate | null> {
    suggest.current?.close();
    setMessage({ text: "住所を探しています..." });
    try {
      const results = await searchAddresses(text);
      if (!isOpen.current) return null;
      if (results.length === 1) return results[0];
      if (results.length > 1) {
        setMessage({ text: "候補から選んでください。" });
        suggest.current?.show(results);
      } else {
        setMessage({ text: "住所が見つかりませんでした。都道府県から入力してください。", error: true });
      }
    } catch (error) {
      console.error(error);
      setMessage({ text: "住所の検索に失敗しました。", error: true });
    }
    return null;
  }

  return (
    <Dialog id="place-dialog" title="訪問先の編集" onClose={onClose}>
      <form id="place-form" onSubmit={handleSubmit}>
        <label>
          名前
          <input
            type="text"
            id="place-name"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setMessage(NO_MESSAGE);
            }}
          />
        </label>
        <div className="suggest">
          <label htmlFor="place-address">住所</label>
          <SuggestInput
            ref={suggest}
            id="place-address"
            required
            value={address}
            onChange={(value) => {
              setAddress(value);
              setMessage(NO_MESSAGE);
            }}
            search={searchAddresses}
            onSelect={(item) => {
              setPicked(item);
              setAddress(item.address);
            }}
          />
        </div>
        <Message id="place-message" message={message} />
        <div className="dialog-buttons">
          <button type="button" id="place-delete" className="text-button" onClick={onDelete}>
            削除する
          </button>
          <button type="submit" className="button" disabled={searching}>
            保存する
          </button>
        </div>
      </form>
    </Dialog>
  );
}
