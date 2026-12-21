export type ChatRole = "user" | "assistant";

// Server shapes (Prisma rows): dates are Date objects.
export type ChatMessage = {
  id: string;
  conversationId: string;
  role: string; // "user" | "assistant", stored as a plain string
  content: string;
  model: string | null; // the model that wrote an assistant reply
  createdAt: Date;
};

export type Conversation = {
  id: string;
  userId: string;
  title: string;
  model: string;
  createdAt: Date;
  updatedAt: Date;
  messages: ChatMessage[];
};

export type ConversationSummary = Omit<Conversation, "messages"> & { preview: string };

// What the browser gets from the JSON API: dates are ISO strings.
type Json<T> = { [K in keyof T]: T[K] extends Date ? string : T[K] };
export type ChatMessageDTO = Json<ChatMessage>;
export type ConversationSummaryDTO = Json<ConversationSummary>;
export type ConversationDTO = Json<Omit<Conversation, "messages">> & { messages: ChatMessageDTO[] };

export type StreamingChunk = {
  type: "text" | "done" | "error" | "meta";
  content?: string;
  /** meta: the conversation this reply is saved in, and the model writing it. */
  conversationId?: string;
  model?: string;
  /** meta after the first reply: the conversation's generated title. */
  title?: string;
};
