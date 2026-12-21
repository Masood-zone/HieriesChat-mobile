"use client";

import { ChatView } from "@/components/chat/chat-view";

// /chat is a new chat. (The Chat tab in the bottom bar links straight to the
// conversation open last, see components/dashboard/bottom-nav.tsx.)
export default function ChatPage() {
  return <ChatView />;
}
