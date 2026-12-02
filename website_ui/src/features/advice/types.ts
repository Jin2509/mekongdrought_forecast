import type { Source } from "@/lib/api/types";

/** Author of a chat message; values double as the `data-role` styling hook. */
export enum ChatRole {
  Bot = "bot",
  User = "user",
}

export interface ChatMessageData {
  role: ChatRole;
  text: string;
  sources?: Source[];
}

export interface AdviceFilterPatch {
  station?: string;
  month?: string;
}
