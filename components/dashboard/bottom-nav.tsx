"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

// The Chat tab reopens the conversation open last (chat-view.tsx keeps it in
// localStorage and fires this event when it changes).
const LAST_CONVERSATION_KEY = "hieries.lastConversation";
const LAST_CONVERSATION_EVENT = "hieries:last-conversation";
function subscribeLastChat(cb: () => void) {
  window.addEventListener(LAST_CONVERSATION_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(LAST_CONVERSATION_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function chatHref() {
  try {
    const id = localStorage.getItem(LAST_CONVERSATION_KEY);
    return id ? `/chat/${id}` : "/chat";
  } catch {
    return "/chat";
  }
}

const TABS = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/chat", label: "Chat", icon: "chat_bubble" },
  { href: "/documents", label: "Docs", icon: "description" },
  { href: "/generate", label: "Generate", icon: "edit_note" },
  { href: "/research", label: "Research", icon: "auto_stories" },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNav() {
  const pathname = usePathname();
  const lastChat = useSyncExternalStore(subscribeLastChat, chatHref, () => "/chat");

  return (
    <nav
      aria-label="Primary"
      className="shrink-0 z-20 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex">
        {TABS.map((tab) => {
          const active = isActive(pathname, tab.href);
          const href = tab.href === "/chat" ? lastChat : tab.href;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold ${
                  active ? "text-gold-text" : "text-muted hover:text-ink"
                }`}
              >
                <span
                  className="material-symbols-outlined text-[22px]"
                  aria-hidden="true"
                  style={
                    active
                      ? { fontVariationSettings: '"FILL" 1, "wght" 500, "GRAD" 0, "opsz" 22' }
                      : undefined
                  }
                >
                  {tab.icon}
                </span>
                <span className="font-label text-label-sm">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}