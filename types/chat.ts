export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
};

export type StreamingChunk = {
  type: "text" | "done" | "error";
  content?: string;
};