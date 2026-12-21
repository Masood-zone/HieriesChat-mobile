import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "react-email";
import type { ReactNode } from "react";

// Shared frame for every email: warm cream page, white card, gold button (the app's light theme).
// Folders starting with "_" are skipped by the React Email preview server (pnpm email:dev).

const colors = {
  page: "#FBF9F4",
  card: "#ffffff",
  text: "#14213D",
  heading: "#14213D",
  muted: "#6b7280",
  border: "#E6E0D0",
  primary: "#B8963E",
};

const font = 'Inter, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const heading = '"Space Grotesk", Inter, -apple-system, "Segoe UI", sans-serif';

export function EmailLayout({
  preview,
  heading: title,
  children,
}: {
  preview: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: colors.page,
          fontFamily: font,
          margin: 0,
          padding: "32px 0",
        }}
      >
        <Container style={{ maxWidth: 480, margin: "0 auto", padding: "0 16px" }}>
          <Text
            style={{
              fontFamily: heading,
              fontSize: 20,
              fontWeight: 600,
              color: colors.heading,
              margin: "0 0 16px",
            }}
          >
            <span
              style={{
                display: "inline-block",
                width: 18,
                height: 18,
                borderRadius: 5,
                backgroundColor: colors.primary,
                verticalAlign: "-2px",
                marginRight: 8,
              }}
            />
            Hieries<span style={{ color: colors.primary }}>Chat</span>
          </Text>
          <Section
            style={{
              backgroundColor: colors.card,
              border: `1px solid ${colors.border}`,
              borderRadius: 12,
              padding: "28px 28px 20px",
            }}
          >
            <Text
              style={{
                fontFamily: heading,
                fontSize: 22,
                color: colors.heading,
                margin: "0 0 12px",
              }}
            >
              {title}
            </Text>
            {children}
          </Section>
          <Text
            style={{
              fontSize: 12,
              color: colors.muted,
              lineHeight: "18px",
              margin: "16px 4px 0",
            }}
          >
            HieriesChat helps you research topics and work with documents. You
            got this email because of activity on your account.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  return (
    <Text style={{ fontSize: 15, lineHeight: "24px", color: colors.text, margin: "0 0 16px" }}>
      {children}
    </Text>
  );
}

export function Small({ children }: { children: ReactNode }) {
  return (
    <Text style={{ fontSize: 13, lineHeight: "20px", color: colors.muted, margin: "0 0 8px" }}>
      {children}
    </Text>
  );
}

export function ActionButton({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Section style={{ margin: "8px 0 20px" }}>
      <Button
        href={href}
        style={{
          backgroundColor: colors.primary,
          color: "#ffffff",
          fontSize: 15,
          fontWeight: 600,
          borderRadius: 8,
          padding: "12px 20px",
          textDecoration: "none",
        }}
      >
        {children}
      </Button>
    </Section>
  );
}

// The raw link, for when the button doesn't work
export function LinkFallback({ href }: { href: string }) {
  return (
    <>
      <Hr style={{ borderColor: colors.border, margin: "8px 0 12px" }} />
      <Small>Button not working? Paste this link into your browser:</Small>
      <Text
        style={{
          fontSize: 12,
          lineHeight: "18px",
          color: colors.primary,
          wordBreak: "break-all",
          margin: 0,
        }}
      >
        {href}
      </Text>
    </>
  );
}