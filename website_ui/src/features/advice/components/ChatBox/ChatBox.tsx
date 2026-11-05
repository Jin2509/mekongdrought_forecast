"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { STATION_BY_ID } from "@/lib/domain/stations";
import { fmtMonth } from "@/lib/utils/format";
import { useChat } from "../../hooks/useChat";
import { ChatMessage } from "../ChatMessage";
import styles from "./ChatBox.module.css";

export function ChatBox({ station, month }: { station: string; month: string }) {
  const { messages, busy, ask } = useChat(station, month);
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText("");
    ask(q);
  }

  return (
    <section className={styles.chat} aria-label="Hỏi đáp">
      <header>
        <h2>Hỏi đáp</h2>
        <p>{STATION_BY_ID[station].name}, {fmtMonth(month)}</p>
      </header>
      <div className={styles.messages} ref={scroller} aria-live="polite">
        {messages.map((m, i) => <ChatMessage key={i} message={m} />)}
        {busy && <ChatMessage message={{ role: "bot", text: "Đang trả lời…" }} />}
      </div>
      <form onSubmit={send}>
        <label htmlFor="chat-input" className={styles.srOnly}>Câu hỏi của bạn</label>
        <input id="chat-input" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off"
               placeholder="Có nên xuống giống Đông Xuân sớm không?" />
        <button type="submit" disabled={busy || !text.trim()} aria-label="Gửi câu hỏi"><Icon name="send" size={18} /></button>
      </form>
    </section>
  );
}
