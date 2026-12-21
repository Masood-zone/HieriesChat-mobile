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

export async function addMessage(
  topicId: string,
  role: "system" | "user" | "assistant",
  content: string,
): Promise<Message> {
  return prisma.message.create({
    data: { topicId, role, content },
  });
}

export async function updateTopicSummary(
  topicId: string,
  summary: string,
): Promise<void> {
  await prisma.topic.update({
    where: { id: topicId },
    data: { summary, updatedAt: new Date() },
  });
}