// 入力欄の下の文言。error なら赤い文字とアイコンで出す
export type FormMessage = { text: string; error?: boolean };

export const NO_MESSAGE: FormMessage = { text: "" };

export default function Message({ id, message }: { id: string; message: FormMessage }) {
  return (
    <p id={id} className={message.error ? "message error" : "message"} role="status">
      {message.text}
    </p>
  );
}
