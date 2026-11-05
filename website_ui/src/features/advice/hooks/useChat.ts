"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Source } from "@/lib/api/types";

export interface ChatMessageData {
  role: "bot" | "user";
  text: string;
  sources?: Source[];
}

const GREETING: ChatMessageData = { role: "bot", text: "Xin chào! Hãy hỏi về hạn, mặn hoặc cách ứng phó cho tỉnh đang chọn." };

export function useChat(station: string, month: string) {
  const [messages, setMessages] = useState<ChatMessageData[]>([GREETING]);
  const [busy, setBusy] = useState(false);

  async function ask(question: string) {
    setMessages((m) => [...m, { role: "user", text: question }]);
    setBusy(true);
    try {
      const r = await api.chat({ message: question, station, month });
      setMessages((m) => [...m, { role: "bot", text: r.answer, sources: r.sources }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "bot", text: `Chưa trả lời được: ${(err as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  }

  return { messages, busy, ask };
}
