import { createFileRoute } from "@tanstack/react-router";
import { Page, meta } from "@/components/Site";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: meta("Privacy Policy — ShrinkPDF", "ShrinkPDF compresses PDFs inside your browser. Your documents never reach our servers.") }),
  component: () => (
    <Page title="Privacy Policy">
      <p>This is a starter policy and should be reviewed before launch.</p>
      <h2>Your documents</h2>
      <p>PDFs you compress are processed entirely in your browser. They are never uploaded to or stored on our servers.</p>
      <h2>What we store</h2>
      <p>We store a daily usage count to apply free plan limits. If you create a Premium account, we store your email, account and subscription status. Payments are handled by our payment provider; we never see your card details.</p>
      <h2>Contact</h2>
      <p>Questions? Email hello@shrinkpdf.app.</p>
    </Page>
  ),
});
