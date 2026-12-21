import {
  ActionButton,
  EmailLayout,
  LinkFallback,
  Paragraph,
  Small,
} from "./_components/layout";

export default function VerifyEmail({
  name,
  url,
}: {
  name?: string | null;
  url: string;
}) {
  return (
    <EmailLayout
      preview="Confirm your email to finish signing up"
      heading="Confirm your email"
    >
      <Paragraph>
        Hi{name ? ` ${name}` : ""}, thanks for signing up. Click the button to
        confirm this is your email address.
      </Paragraph>
      <ActionButton href={url}>Confirm email</ActionButton>
      <Small>
        If you didn&apos;t sign up for HieriesChat, you can ignore this email.
      </Small>
      <LinkFallback href={url} />
    </EmailLayout>
  );
}

VerifyEmail.PreviewProps = {
  name: "Ada",
  url: "http://localhost:3000/api/auth/verify-email?token=example",
};