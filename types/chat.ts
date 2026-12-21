export type ChatRole = "user" | "assistant";

/** An image kept with a user message: only a small thumbnail (the full image is never stored). */
export type ImageAttachment = {
  kind: "image";
  name: string;
  thumbUrl: string; // data:image/jpeg;base64,… (≤ ~25 KB)
  width?: number;
  height?: number;
};

// Server shapes (Prisma rows): dates are Date objects.
export type ChatMessage = {
  id: string;
  conversationId: string;
  role: string; // "user" | "assistant", stored as a plain string
  content: string;
  model: string | null; // the model that wrote an assistant reply
  /** Images on a user message (Prisma Json: ImageAttachment[] | null). */
  attachments: unknown;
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
export type ChatMessageDTO = Omit<Json<ChatMessage>, "attachments"> & { attachments: ImageAttachment[] | null };
export type ConversationSummaryDTO = Json<ConversationSummary>;
export type ConversationDTO = Json<Omit<Conversation, "messages">> & { messages: ChatMessageDTO[] };

export type StreamingChunk = {
  /** status: progress before the reply starts, e.g. "Reading image…". */
  type: "text" | "done" | "error" | "meta" | "status";
  content?: string;
  /** meta: the conversation this reply is saved in, and the model writing it. */
  conversationId?: string;
  model?: string;
  /** meta after the first reply: the conversation's generated title. */
  title?: string;
  /** meta after images are read: the saved user message (text + image notes). */
  userContent?: string;
};
