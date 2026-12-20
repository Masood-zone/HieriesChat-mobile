export type Topic = {
  id: string;
  userId: string;
  title: string;
  summary: string | null;
  createdAt: Date;
  updatedAt: Date;
  messages: Message[];
};

export type Message = {
  id: string;
  topicId: string;
  role: string; // "system" | "user" | "assistant" — stored as plain string in DB
  content: string;
  createdAt: Date;
};