import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { prisma } from "./prisma";
import { sendEmail } from "./email";
import VerifyEmail from "@/emails/verify-email";
import ResetPasswordEmail from "@/emails/reset-password";
import PasswordChangedEmail from "@/emails/password-changed";
import WelcomeEmail from "@/emails/welcome";

// Better Auth: sign-up / sign-in (email + password, Google, GitHub), sessions.
// Its HTTP endpoints live at /api/auth/* (app/api/auth/[...all]/route.ts).
// BETTER_AUTH_SECRET and BETTER_AUTH_URL are read from the environment by Better Auth itself.

const appUrl = () =>
  (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/+$/, "");

// Only add a provider when its keys are set, so local dev works without every OAuth app
// (pattern from HieriesVault apps/web/lib/auth.js).
function socialProviders() {
  const providers: Record<string, { clientId: string; clientSecret: string; callbackURL: string }> = {};
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    providers.google = {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: `${appUrl()}/dashboard`,
    };
  }
  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    providers.github = {
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: `${appUrl()}/dashboard`,
    };
  }
  return providers;
}

export const enabledProviders = Object.keys(socialProviders());

export const auth = betterAuth({
  appName: "HieriesChat",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your HieriesChat password",
        react: <ResetPasswordEmail name={user.name} url={url} />,
      });
    },
    onPasswordReset: async ({ user }) => {
      await sendEmail({
        to: user.email,
        subject: "Your HieriesChat password was changed",
        react: (
          <PasswordChangedEmail
            name={user.name}
            url={`${appUrl()}/dashboard`}
          />
        ),
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true, // signing in with an unverified email sends a fresh link
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Confirm your email for HieriesChat",
        react: <VerifyEmail name={user.name} url={url} />,
      });
    },
  },

  socialProviders: socialProviders(),
  account: {
    accountLinking: {
      enabled: true,
      // "Continue with GitHub" with the same (provider-verified) email joins the existing account...
      trustedProviders: ["google", "github"],
      // ...but only if that account's email was confirmed. Otherwise someone could sign up with your email
      // (without confirming it) and have your Google/GitHub sign-in linked into their account.
      requireLocalEmailVerified: true,
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
  },
  secret: process.env.BETTER_AUTH_SECRET!,
  baseURL: appUrl(),
  advanced: {
    database: {
      validateSchema: true,
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Welcome email after sign-up (any method). Fire-and-forget: a mail
        // failure must never block account creation.
        after: async (user) => {
          try {
            await sendEmail({
              to: user.email,
              subject: "Welcome to HieriesChat",
              react: (
                <WelcomeEmail name={user.name} url={`${appUrl()}/dashboard`} />
              ),
            });
          } catch (error) {
            console.error("[email] welcome email failed:", error);
          }
        },
      },
    },
  },

  plugins: [nextCookies()], // nextCookies must stay last — required on Next.js App Router
});

export type Session = typeof auth.$Infer.Session;