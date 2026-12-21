import { prisma } from "@/lib/prisma";
import { stripImageNotes } from "@/lib/image-notes";
import type { Conversation, ConversationSummary, ChatRole, ImageAttachment } from "@/types/chat";

// Every query is scoped to the owner: another user's id behaves like a missing one.

export async function listConversations(userId: string): Promise<ConversationSummary[]> {
  const rows = await prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 200,
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1, select: { content: true, role: true } } },
  });
  return rows.map(({ messages, ...c }) => ({
    ...c,
    preview: messages[0] ? (stripImageNotes(messages[0].content) || "Image").slice(0, 140) : "",
  }));
}

export async function getConversation(userId: string, id: string): Promise<Conversation | null> {
  return prisma.conversation.findFirst({
    where: { id, userId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
}

export async function createConversation(
  userId: string,
  { model, title }: { model: string; title?: string },
): Promise<Conversation> {
  return prisma.conversation.create({
    data: { userId, model, ...(title ? { title } : {}) },
    include: { messages: true },
  });
}

/** Rename and/or switch model. Returns null when the conversation isn't the user's. */
export async function updateConversation(
  userId: string,
  id: string,
  data: { title?: string; model?: string },
): Promise<Conversation | null> {
  const { count } = await prisma.conversation.updateMany({ where: { id, userId }, data });
  return count ? getConversation(userId, id) : null;
}

export async function deleteConversation(userId: string, id: string): Promise<boolean> {
  const { count } = await prisma.conversation.deleteMany({ where: { id, userId } });
  return count > 0;
}

/** Add a message and bump the conversation so it sorts to the top of the history. */
export async function addChatMessage(
  conversationId: string,
  role: ChatRole,
  content: string,
  model?: string,
  attachments?: ImageAttachment[],
) {
  const [message] = await prisma.$transaction([
    prisma.chatMessage.create({
      data: { conversationId, role, content, model: model ?? null, ...(attachments?.length ? { attachments } : {}) },
    }),
    prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
  ]);
  return message;
}

/** Set the title only while it is still the default (a user rename wins). */
export async function setAutoTitle(conversationId: string, title: string): Promise<void> {
  await prisma.conversation.updateMany({ where: { id: conversationId, title: "New chat" }, data: { title } });
}

export async function deleteChatMessage(conversationId: string, messageId: string): Promise<void> {
  await prisma.chatMessage.deleteMany({ where: { id: messageId, conversationId } });
}
