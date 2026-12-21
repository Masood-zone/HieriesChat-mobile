"use client";

import { useParams } from "next/navigation";
import { ChatView } from "@/components/chat/chat-view";

// useParams (not the params prop) like research/[topicId]: no suspending
// segment, so instant navigation validates under cacheComponents.
export default function ConversationPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  // Keyed on the id: opening another chat starts from a clean view.
  return <ChatView key={conversationId} conversationId={conversationId} />;
}
