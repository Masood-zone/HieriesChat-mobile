import {
  ActionButton,
  EmailLayout,
  LinkFallback,
  Paragraph,
  Small,
} from "./_components/layout";

export default function ResetPasswordEmail({
  name,
  url,
}: {
  name?: string | null;
  url: string;
}) {
  return (
    <EmailLayout
      preview="Reset your HieriesChat password"
      heading="Reset your password"
    >
      <Paragraph>
        Hi{name ? ` ${name}` : ""}, someone asked to reset the password for
        your account. Click the button to choose a new one.
      </Paragraph>
      <ActionButton href={url}>Choose a new password</ActionButton>
      <Small>
        The link works for 1 hour. If you didn&apos;t ask for this, ignore this
        email: your password stays the same.
      </Small>
      <LinkFallback href={url} />
    </EmailLayout>
  );
}

ResetPasswordEmail.PreviewProps = {
  name: "Ada",
  url: "http://localhost:3000/api/auth/reset-password/example",
};