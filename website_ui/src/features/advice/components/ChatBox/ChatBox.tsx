"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { STATION_BY_ID } from "@/lib/domain/stations";
import { formatMonth } from "@/lib/utils/format";
import { useChat } from "../../hooks/useChat";
import { ChatRole } from "../../types";
import { ChatMessage } from "../ChatMessage";
import styles from "./ChatBox.module.css";

export interface ChatBoxProps {
  station: string;
  month: string;
}

export function ChatBox({ station, month }: ChatBoxProps) {
  const { messages, isBusy, ask } = useChat(station, month);
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, isBusy]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const question = text.trim();
    if (!question || isBusy) return;
    setText("");
    void ask(question);
  }

  return (
    <section className={styles.chat} aria-label="Hỏi đáp">
      <header>
        <h2>Hỏi đáp</h2>
        <p>{STATION_BY_ID[station]?.name ?? station}, {formatMonth(month)}</p>
      </header>
      <div className={styles.messages} ref={scroller} aria-live="polite">
        {messages.map((message, i) => <ChatMessage key={i} message={message} />)}
        {isBusy && <ChatMessage message={{ role: ChatRole.Bot, text: "Đang trả lời…" }} />}
      </div>
      <form onSubmit={handleSubmit}>
        <label htmlFor="chat-input" className={styles.srOnly}>Câu hỏi của bạn</label>
        <input id="chat-input" value={text} onChange={(event) => setText(event.target.value)} autoComplete="off"
               placeholder="Có nên xuống giống Đông Xuân sớm không?" />
        <button type="submit" disabled={isBusy || !text.trim()} aria-label="Gửi câu hỏi"><Icon name="send" size={18} /></button>
      </form>
    </section>
  );
}
