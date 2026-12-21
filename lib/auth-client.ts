export const baseURL =
  typeof window !== "undefined"
    ? window.location.origin
    : process.env.NEXT_PUBLIC_BETTER_AUTH_URL;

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

// Better Auth has no GET /sign-in/:provider route — social sign-in is
// POST /sign-in/social, which returns { url, redirect: true }. The caller
// navigates the browser to `url` to start the OAuth flow.
export async function getSocialSignInUrl(provider: "google" | "github"): Promise<{
  ok: boolean;
  url?: string;
  error?: string;
}> {
  const res = await fetch(`${baseURL}/api/auth/sign-in/social`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      provider,
      callbackURL: `${window.location.origin}/dashboard`,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data?.url !== "string") {
    return { ok: false, error: data?.error ?? "Could not start sign-in" };
  }
  return { ok: true, url: data.url };
}

export async function signOut() {
  await fetch(`${baseURL}/api/auth/sign-out`, {
    method: "POST",
    credentials: "include",
  });
}

export async function getSession(): Promise<{ data: SessionData | null }> {
  try {
    const res = await fetch(`${baseURL}/api/auth/get-session`, {
      method: "GET",
      credentials: "include",
    });
    if (!res.ok) return { data: null };
    // Better Auth returns { session, user } when signed in — or plain null
    // (with status 200) when signed out. Never trust the shape blindly.
    const json = await res.json().catch(() => null);
    if (
      !json ||
      typeof json !== "object" ||
      !("user" in json) ||
      !json.user ||
      typeof json.user !== "object"
    ) {
      return { data: null };
    }
    return { data: json as SessionData };
  } catch {
    return { data: null };
  }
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