<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- PDF compression runs fully in the browser (src/lib/compress.ts, pdfjs + pdf-lib, loaded dynamically); PDFs must never be sent to the server — privacy is the product's promise.
- Google Drive/Dropbox use browser-only pickers (src/lib/cloud.ts) with publishable VITE_ keys; files go cloud↔device directly, never via our server (privacy promise).
- Entitlements: Premium = active row in `subscriptions` or unexpired `day_passes`, written only by the signed payments webhook; client reads via `useAccount`, server via `has_premium()`. Why: one source of truth for access.
- All ad placements use AdSlot's ready/premium gate; signed-in accounts refresh on focus and every 15 seconds while visible so upgrades in another tab remove ads without a reload.
- Free daily limit is counted server-side in `usage_counts` by hashed IP + device id (+ user id) via `bump_usage`; only counts, never file data. Why: survives private browsing while keeping the privacy promise.
- The sitemap derives static URLs from required route-level staticData.sitemap decisions; exclude private/auth/payment endpoints and omit lastmod without authoritative page-specific dates so discovery stays accurate.
