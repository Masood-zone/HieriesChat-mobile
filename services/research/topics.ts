import { prisma } from "@/lib/prisma";
import type { Topic, Message } from "@/types/research";

export async function listTopics(userId: string): Promise<Topic[]> {
  return prisma.topic.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    // Preview line on the list page: the LATEST message, not the first one.
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
}

export async function getTopic(userId: string, topicId: string): Promise<Topic | null> {
  return prisma.topic.findFirst({
    where: { id: topicId, userId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
}

export async function createTopic(
  userId: string,
  title: string,
): Promise<Topic> {
  return prisma.topic.create({
    data: { userId, title },
    include: { messages: true },
  });
}

/** Add a message and bump the topic so it sorts to the top of the list. */
export async function addMessage(
  topicId: string,
  role: "system" | "user" | "assistant",
  content: string,
): Promise<Message> {
  const [message] = await prisma.$transaction([
    prisma.message.create({ data: { topicId, role, content } }),
    prisma.topic.update({ where: { id: topicId }, data: { updatedAt: new Date() } }),
  ]);
  return message;
}
