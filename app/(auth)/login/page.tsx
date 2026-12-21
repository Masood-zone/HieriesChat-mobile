"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSignIn, signInSchema, type SignInInput } from "@/hooks/useAuth";
import { SocialButtons } from "@/components/auth/social-buttons";

function safeNext(value: string | null): string {
  // Only allow same-site relative paths — never an external URL.
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/dashboard";
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const signIn = useSignIn();

  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: SignInInput) {
    try {
      await signIn.mutateAsync(values);
      await router.push(next);
    } catch {
      // mutation error is surfaced via formError state below
    }
  }

  return (
    <main className="min-h-[884px] w-full max-w-[390px] mx-auto flex flex-col justify-between px-page-margin pt-14 pb-8">
      <header className="flex-1 flex flex-col items-center justify-center text-center pt-6 pb-8">
        <div
          className="mb-5 flex items-center justify-center"
          aria-hidden="true"
        >
          <svg
            width="72"
            height="72"
            viewBox="0 0 72 72"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M36 6C36.6 10.6 38.4 12.4 43 13C38.4 13.6 36.6 15.4 36 20C35.4 15.4 33.6 13.6 29 13C33.6 12.4 35.4 10.6 36 6Z"
              fill="#B8963E"
            ></path>
            <path
              d="M27.5 18.5C22.2 19.6 18.8 23.2 21.4 27.6C22.4 29.2 24.4 29.7 25.8 28.6C27.0 27.7 26.8 26.0 25.9 24.9C24.8 23.6 25.8 22.0 28.2 21.4C29.6 21.0 30.2 19.8 29.7 18.9C29.3 18.3 28.4 18.3 27.5 18.5Z"
              fill="#B8963E"
            ></path>
            <path
              d="M44.5 18.5C49.8 19.6 53.2 23.2 50.6 27.6C49.6 29.2 47.6 29.7 46.2 28.6C45.0 27.7 45.2 26.0 46.1 24.9C47.2 23.6 46.2 22.0 43.8 21.4C42.4 21.0 41.8 19.8 42.3 18.9C42.7 18.3 43.6 18.3 44.5 18.5Z"
              fill="#B8963E"
            ></path>
            <rect
              x="20"
              y="31"
              width="9"
              height="33"
              rx="3.5"
              fill="#14213D"
            ></rect>
            <rect
              x="43"
              y="31"
              width="9"
              height="33"
              rx="3.5"
              fill="#14213D"
            ></rect>
            <rect
              x="26"
              y="43.5"
              width="20"
              height="8"
              rx="1.5"
              fill="#14213D"
            ></rect>
          </svg>
        </div>
        <h1 className="font-headline text-headline-lg text-ink mb-3">
          Hieries<span className="text-gold-text">Chat</span>
        </h1>
        <p className="font-body text-body-lg text-muted text-pretty max-w-[300px]">
          Sign in to keep your chats and research.
        </p>
      </header>

      <section className="flex flex-col gap-gutter-lg pb-2">
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-gutter-md"
        >
          <div className="flex flex-col gap-gutter-sm w-full">
            <label
              htmlFor="email-input"
              className="font-label text-label-md text-ink"
            >
              Email
            </label>
            <input
              id="email-input"
              type="email"
              autoComplete="email"
              placeholder="ada@example.com"
              className="flex-1 min-w-0 border border-border rounded-md bg-surface p-3 text-ink placeholder:text-faint font-body text-body-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <p className="font-label text-label-sm text-danger text-left">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-gutter-sm w-full">
            <label
              htmlFor="password-input"
              className="font-label text-label-md text-ink"
            >
              Password
            </label>
            <input
              id="password-input"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              className="flex-1 min-w-0 border border-border rounded-md bg-surface p-3 text-ink placeholder:text-faint font-body text-body-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p className="font-label text-label-sm text-danger text-left">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          {signIn.error && (
            <p className="font-label text-label-sm text-danger text-center">
              {signIn.error.message || "Could not sign in. Try again."}
            </p>
          )}

          <button
            type="submit"
            disabled={signIn.isPending}
            className="w-full inline-flex items-center justify-center min-h-[48px] px-6 rounded-md bg-primary text-on-primary font-label text-label-lg transition-colors hover:opacity-95 disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold active:opacity-90"
          >
            Continue
          </button>
        </form>

        <SocialButtons />

        <p className="font-label text-label-sm text-muted text-center">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-label text-label-sm text-gold-text underline hover:opacity-90"
          >
            Create one
          </Link>
        </p>
      </section>
    </main>
  );
}

export default function LoginPage() {
  // useSearchParams needs a Suspense boundary during prerender.
  return (
    <Suspense
      fallback={
        <main className="min-h-[884px] w-full max-w-[390px] mx-auto flex items-center justify-center">
          <span
            className="material-symbols-outlined text-[32px] text-gold animate-spin"
            aria-label="Loading"
          >
            progress_activity
          </span>
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
