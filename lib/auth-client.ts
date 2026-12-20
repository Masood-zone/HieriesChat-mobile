import { auth } from "./auth";

export const baseURL =
  typeof window !== "undefined"
    ? window.location.origin
    : process.env.NEXT_PUBLIC_BETTER_AUTH_URL ?? auth.options.baseURL;

async function authRequest(
  path: string,
  body: unknown,
  init?: RequestInit,
): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  const res = await fetch(`${baseURL}/api/auth${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    ...init,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: data?.error ?? "Request failed" };
  return { ok: true, data };
}

export async function signInWithEmailAndPassword(body: {
  email: string;
  password: string;
  rememberMe?: boolean;
}) {
  return authRequest("/sign-in/email", body);
}

export async function signUpWithEmailAndPassword(body: {
  name: string;
  email: string;
  password: string;
}) {
  return authRequest("/sign-up/email", body);
}

export async function signOut() {
  await fetch(`${baseURL}/api/auth/sign-out`, {
    method: "POST",
    credentials: "include",
  });
}

export async function getSession() {
  const res = await fetch(`${baseURL}/api/auth/get-session`, {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) return { data: null };
  const json = await res.json();
  return { data: json.session ?? json };
}

export interface SessionData {
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  session: {
    id: string;
    token: string;
    expiresAt: string;
  } | null;
}