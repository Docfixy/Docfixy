import { createFileRoute } from "@tanstack/react-router";
import { Page, meta } from "@/components/Site";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: meta("Terms of Service — ShrinkPDF", "Terms for using ShrinkPDF's free and Premium PDF compression.") }),
  component: () => (
    <Page title="Terms of Service">
      <p>This is a starter version and should be reviewed before launch.</p>
      <h2>The service</h2>
      <p>ShrinkPDF reduces PDF file sizes in your browser. Results depend on the document; we don't guarantee a specific size, and compressed pages may lose selectable text.</p>
      <h2>Free and Premium</h2>
      <p>The free plan allows 3 compressions per day up to 20 MB. Premium costs $5.99/month, renews monthly and can be cancelled anytime. Premium usage is subject to fair use.</p>
      <h2>Your responsibility</h2>
      <p>Keep your original files. Only compress documents you have the right to use.</p>
    </Page>
  ),
});
