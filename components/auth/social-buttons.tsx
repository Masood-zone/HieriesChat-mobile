"use client";

import { useState } from "react";
import { getSocialSignInUrl } from "@/lib/auth-client";

function useSocialSignIn() {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signInSocial(provider: "google" | "github") {
    setPending(provider);
    setError(null);
    // Better Auth exposes POST /sign-in/social (there is no GET /sign-in/:provider);
    // it returns the provider's authorize URL, which we navigate to full-page.
    const result = await getSocialSignInUrl(provider);
    if (!result.ok || !result.url) {
      setError(result.error ?? "Could not start sign-in");
      setPending(null);
      return;
    }
    // Full-page navigation to the provider's OAuth consent screen.
    window.location.href = result.url;
  }

  return { signInSocial, pending, error };
}

const buttonClass =
  "inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 rounded-md border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

export function SocialButtons() {
  const { signInSocial, pending, error } = useSocialSignIn();
  return (
    <div className="flex flex-col items-center text-center gap-gutter-sm">
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pending !== null}
        onClick={() => signInSocial("google")}
        className={buttonClass}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            fill="#4285F4"
            d="M23.52 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.89-3.02c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.11A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.29 14.27a7.21 7.21 0 0 1 0-4.54V6.62H1.28a12 12 0 0 0 0 10.76l4.01-3.11Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.78c1.76 0 3.34.6 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4.01 3.11C6.23 6.89 8.88 4.78 12 4.78Z"
          />
        </svg>
        <span className="font-label text-label-md">Continue with Google</span>
      </button>
      <button
        type="button"
        disabled={pending !== null}
        onClick={() => signInSocial("github")}
        className={buttonClass}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className="shrink-0"
        >
          <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11.04 11.04 0 0 1 5.78 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.59.24 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.67.41.35.77 1.05.77 2.12 0 1.53-.01 2.76-.01 3.14 0 .3.2.67.8.55A12.01 12.01 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
        </svg>
        <span className="font-label text-label-md">Continue with GitHub</span>
      </button>
    </div>
  );
}