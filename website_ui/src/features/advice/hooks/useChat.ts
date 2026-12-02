"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { ChatRole, type ChatMessageData } from "../types";

const GREETING: ChatMessageData = { role: ChatRole.Bot, text: "Xin chào! Hãy hỏi về hạn, mặn hoặc cách ứng phó cho tỉnh đang chọn." };

export interface ChatState {
  messages: ChatMessageData[];
  isBusy: boolean;
  ask: (question: string) => Promise<void>;
}

/** Conversation with the advice assistant for one province and issue month. */
export function useChat(station: string, month: string): ChatState {
  const [messages, setMessages] = useState<ChatMessageData[]>([GREETING]);
  const [isBusy, setIsBusy] = useState(false);

  async function ask(question: string) {
    setMessages((current) => [...current, { role: ChatRole.User, text: question }]);
    setIsBusy(true);
    try {
      const reply = await api.chat({ message: question, station, month });
      setMessages((current) => [...current, { role: ChatRole.Bot, text: reply.answer, sources: reply.sources }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setMessages((current) => [...current, { role: ChatRole.Bot, text: `Chưa trả lời được: ${message}` }]);
    } finally {
      setIsBusy(false);
    }
  }

  return { messages, isBusy, ask };
}
