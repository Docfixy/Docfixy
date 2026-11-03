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
