import {
  ActionButton,
  EmailLayout,
  Paragraph,
  Small,
} from "./_components/layout";

export default function WelcomeEmail({
  name,
  url,
}: {
  name?: string | null;
  url: string;
}) {
  return (
    <EmailLayout
      preview="Welcome to HieriesChat"
      heading="Welcome aboard"
    >
      <Paragraph>
        Hi{name ? ` ${name}` : ""}, your HieriesChat account is ready. Here is
        what you can do right away:
      </Paragraph>
      <Paragraph>
        • <strong>Chat</strong> — ask anything, with optional search mode and
        document attachments.
        <br />• <strong>Research</strong> — save conversations as topics and
        keep digging into them.
        <br />• <strong>Documents</strong> — upload a PDF or DOCX and chat with
        the AI about what&apos;s inside.
        <br />• <strong>Generate</strong> — turn topics into professional Word
        and PDF documents.
      </Paragraph>
      <ActionButton href={url}>Open HieriesChat</ActionButton>
      <Small>You&apos;re getting this because you just created an account.</Small>
    </EmailLayout>
  );
}

WelcomeEmail.PreviewProps = {
  name: "Ada",
  url: "http://localhost:3000/dashboard",
};