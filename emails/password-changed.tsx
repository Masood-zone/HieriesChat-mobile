import {
  ActionButton,
  EmailLayout,
  Paragraph,
  Small,
} from "./_components/layout";

export default function PasswordChangedEmail({
  name,
  url,
}: {
  name?: string | null;
  url: string;
}) {
  return (
    <EmailLayout
      preview="Your HieriesChat password was changed"
      heading="Your password was changed"
    >
      <Paragraph>
        Hi{name ? ` ${name}` : ""}, the password for your HieriesChat account
        was just changed, and every device was signed out.
      </Paragraph>
      <Small>If this was you, there&apos;s nothing else to do.</Small>
      <Paragraph>
        If it wasn&apos;t you, reset your password right away to lock the other
        person out:
      </Paragraph>
      <ActionButton href={url}>Reset password</ActionButton>
    </EmailLayout>
  );
}

PasswordChangedEmail.PreviewProps = {
  name: "Ada",
  url: "http://localhost:3000/forgot-password",
};