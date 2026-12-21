"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "@/lib/auth-client";

export default function SettingsPage() {
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  return (
    <section className="flex flex-col gap-section pb-6">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg text-ink">Settings</h1>
      </div>
      <div className="flex flex-col gap-gutter-md">
        <div className="rounded-md border border-border bg-surface p-4">
          <h2 className="font-label text-label-md text-muted uppercase tracking-wider mb-3">Account</h2>
          <p className="font-body text-body-lg text-muted">
            Your account is tied to your email address. Password changes and profile edits come next.
          </p>
        </div>
        <div className="rounded-md border border-border bg-surface p-4">
          <h2 className="font-label text-label-md text-muted uppercase tracking-wider mb-3">AI provider</h2>
          <p className="font-body text-body-lg text-muted">
            HieriesChat runs its AI on NVIDIA NIM, server-side. No API key or setup needed on your end.
          </p>
        </div>
        <button
          type="button"
          disabled={signingOut}
          onClick={async () => {
            setSigningOut(true);
            try {
              await signOut();
              // Clear cached queries (session, topics) so the next page
              // starts from a signed-out state.
              queryClient.clear();
              router.replace("/login");
            } catch {
              setSigningOut(false);
            }
          }}
          className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-md border border-danger bg-danger-tint text-danger font-label text-label-md hover:bg-danger active:bg-danger transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </section>
  );
}
