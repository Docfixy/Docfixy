import { createFileRoute } from "@tanstack/react-router";
import { Page, seoHead } from "@/components/Site";

export const Route = createFileRoute("/terms")({
  staticData: { sitemap: true },
  head: () => seoHead("/terms", "Terms of Service — DocFixy", "The terms for using DocFixy's free plan, 24-hour Day Pass and Premium subscription."),
  component: () => (
    <Page title="Terms of Service">
      <p><em>Last updated: November 9, 2026</em></p>
      <p>These terms apply when you use docfixy.com ("DocFixy"). By using the site, you agree to them. If you don't agree, please don't use DocFixy.</p>

      <h2>1. The service</h2>
      <p>DocFixy makes PDF files smaller, entirely inside your browser. Results depend on your document. Some files, like scans that are already compressed, may not shrink much. When a target size can't be reached while keeping the file readable, we tell you and give you the smallest readable version instead. We don't guarantee any specific size or result.</p>

      <h2>2. Plans</h2>
      <ul>
        <li><strong>Free:</strong> 3 compressions per day, files up to 20 MB, batches of up to 3 PDFs. No account needed. Free use may include ads.</li>
        <li><strong>24-hour Day Pass ($1.99, one-time):</strong> Premium features for 24 hours from purchase. It does not renew. Buying another pass while one is active adds 24 hours to the time left.</li>
        <li><strong>Premium ($5.99/month):</strong> files up to 200 MB, batches of up to 20 PDFs, all compression settings and no ads. Renews automatically every month until cancelled.</li>
      </ul>
      <p>Paid plans are subject to fair use. Prices may change; we'll tell subscribers before a change takes effect.</p>

      <h2>3. Billing, cancellation and refunds</h2>
      <p>Payments are processed securely by Stripe. You can cancel Premium at any time from your account page. You keep Premium until the end of the month you've paid for, and you won't be charged again. If a renewal payment fails, you keep access while the payment is retried; access ends if it never goes through. Starting Premium while a Day Pass is active doesn't refund the remaining pass time. Payments are generally non-refundable, but if something went wrong, email us and we'll make it right.</p>

      <h2>4. Your files and responsibilities</h2>
      <p>Your documents stay on your device and remain yours. Only compress files you have the right to use. Always keep your original files: compression permanently changes the copy you download, and you are responsible for checking the result before you submit it anywhere.</p>

      <h2>5. Acceptable use</h2>
      <p>Don't misuse DocFixy. That includes trying to get around usage limits, automating or reselling the service, interfering with the site, or using it for anything illegal. We may suspend accounts that break these rules.</p>

      <h2>6. Third-party services</h2>
      <p>Google Drive, Dropbox, Google sign-in and Stripe are run by other companies under their own terms. We're not responsible for their availability or actions.</p>

      <h2>7. Disclaimer</h2>
      <p>DocFixy is provided "as is" without warranties of any kind. We don't promise that the service will be uninterrupted, error-free or that any website or portal will accept your compressed file.</p>

      <h2>8. Limitation of liability</h2>
      <p>To the fullest extent allowed by law, DocFixy isn't liable for indirect or consequential losses, including lost data or missed deadlines. Our total liability is limited to the amount you paid us in the 12 months before the claim.</p>

      <h2>9. Changes</h2>
      <p>We may update these terms. We'll change the date above, and continuing to use DocFixy means you accept the updated terms.</p>

      <h2>10. Contact</h2>
      <p>Questions? Email <a href="mailto:support@docfixy.com">support@docfixy.com</a>.</p>
    </Page>
  ),
});
