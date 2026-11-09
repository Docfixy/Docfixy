import { createFileRoute } from "@tanstack/react-router";
import { Page, meta } from "@/components/Site";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: meta("Privacy Policy — DocFixy", "DocFixy compresses PDFs inside your browser. Your documents never reach our servers.") }),
  component: () => (
    <Page title="Privacy Policy">
      <h2>Your documents</h2>
      <p>PDFs you compress are processed entirely in your browser. They are never uploaded to or stored on our servers.</p>
      <h2>What we store</h2>
      <p>We store a daily usage count to apply free plan limits. If you create a Premium account, we store your email, account and subscription status. Payments are handled by our payment provider; we never see your card details.</p>
      <h2>Google Drive and Dropbox</h2>
      <p>If you choose to import from or save to Google Drive, DocFixy asks for the <code>drive.file</code> permission. This only lets DocFixy open the specific files you pick and save the compressed files you choose to save. We cannot see any other files in your Drive. Files move directly between your Google account and your browser; they are never sent to or stored on our servers. We don't share, sell, or use Google user data for ads or any purpose other than this import and save feature. Dropbox works the same way: only the file you pick is read, directly in your browser.</p>
      <p>DocFixy's use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.</p>
      <h2>Contact</h2>
      <p>Questions? Email support@docfixy.com.</p>
    </Page>
  ),
});
