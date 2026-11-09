// Browser-only Google Drive / Dropbox pickers. Files travel directly between the
// user's cloud account and their device — never through DocFixy's servers.
/* eslint-disable @typescript-eslint/no-explicit-any */

const env = import.meta.env as Record<string, string | undefined>;
let gcfg: Promise<{ apiKey: string; clientId: string; appId: string }> | null = null;
async function google() {
  if (!gcfg) gcfg = import("@/utils/google.functions").then((m) => m.getGoogleConfig()).catch((e) => { gcfg = null; throw e; });
  const c = await gcfg;
  if (!c.apiKey || !c.clientId) throw new Error("Google Drive isn't set up yet.");
  return c;
}
// Prefetch so the Google sign-in popup opens right on click (browsers block delayed popups).
if (typeof window !== "undefined") setTimeout(() => google().catch(() => {}), 1500);
const DROPBOX_KEY = env["VITE_DROPBOX_APP_KEY"] || "zrxpk0b8cigqqjx";
export const DROPBOX_READY = !!DROPBOX_KEY;

const w = () => window as any;
const loaded = new Map<string, Promise<void>>();
function loadScript(src: string, attrs: Record<string, string> = {}) {
  if (!loaded.has(src)) {
    loaded.set(src, new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src; s.async = true;
      Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
      s.onload = () => res(); s.onerror = () => rej(new Error("Couldn't load " + src));
      document.head.appendChild(s);
    }));
  }
  return loaded.get(src)!;
}

// ---- Dropbox (Chooser) ----
export async function pickFromDropbox(multi: boolean): Promise<File[]> {
  if (!DROPBOX_READY) throw new Error("Dropbox import isn't set up yet.");
  await loadScript("https://www.dropbox.com/static/api/2/dropins.js", { id: "dropboxjs", "data-app-key": DROPBOX_KEY });
  const picked: { link: string; name: string }[] = await new Promise((res) => {
    let done = false;
    const finish = (v: { link: string; name: string }[]) => { if (done) return; done = true; window.removeEventListener("focus", onFocus); res(v); };
    // Closing the Dropbox window with its X doesn't always fire `cancel` — treat focus returning as a cancel.
    const onFocus = () => setTimeout(() => finish([]), 1500);
    setTimeout(() => window.addEventListener("focus", onFocus), 500);
    w().Dropbox.choose({ linkType: "direct", extensions: [".pdf"], multiselect: multi, success: finish, cancel: () => finish([]) });
  });
  return Promise.all(picked.map(async (f) => new File([await (await fetch(f.link)).blob()], f.name, { type: "application/pdf" })));
}

// ---- Google Drive (Picker + upload) ----
const SCOPE = "https://www.googleapis.com/auth/drive.file";
let token: { value: string; exp: number } | null = null;

async function googleToken(): Promise<string> {
  if (token && token.exp > Date.now()) return token.value;
  const cfg = await google();
  await loadScript("https://accounts.google.com/gsi/client");
  return new Promise((res, rej) => {
    const client = w().google.accounts.oauth2.initTokenClient({
      client_id: cfg.clientId, scope: SCOPE,
      callback: (r: any) => {
        if (r.error) return rej(new Error("Google sign-in was cancelled."));
        token = { value: r.access_token, exp: Date.now() + (r.expires_in - 60) * 1000 };
        res(r.access_token);
      },
      // Fires when the user closes the Google popup or it fails to open.
      error_callback: () => rej(new Error("Google sign-in was closed. Try again when you're ready.")),
    });
    client.requestAccessToken();
  });
}

export async function pickFromDrive(multi: boolean): Promise<File[]> {
  const cfg = await google();
  await loadScript("https://apis.google.com/js/api.js");
  await new Promise<void>((r) => w().gapi.load("picker", () => r()));
  const t = await googleToken();
  const g = w().google;
  const docs: { id: string; name: string }[] = await new Promise((res) => {
    const view = new g.picker.DocsView(g.picker.ViewId.DOCS).setMimeTypes("application/pdf");
    let b = new g.picker.PickerBuilder().addView(view).setOAuthToken(t).setDeveloperKey(cfg.apiKey)
      .setCallback((d: any) => {
        if (d.action === g.picker.Action.PICKED) res(d.docs);
        else if (d.action === g.picker.Action.CANCEL || d.action === "cancel") res([]);
      });
    b = b.setAppId(cfg.appId);
    if (multi) b = b.enableFeature(g.picker.Feature.MULTISELECT_ENABLED);
    b.build().setVisible(true);
  });
  return Promise.all(docs.map(async (d) => {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${d.id}?alt=media`, { headers: { Authorization: `Bearer ${t}` } });
    if (!r.ok) throw new Error("Couldn't download " + d.name);
    return new File([await r.blob()], d.name, { type: "application/pdf" });
  }));
}

export async function saveToDrive(data: Blob, name: string): Promise<void> {
  await google();
  const t = await googleToken();
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify({ name, mimeType: data.type })], { type: "application/json" }));
  form.append("file", data);
  const r = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {
    method: "POST", headers: { Authorization: `Bearer ${t}` }, body: form,
  });
  if (!r.ok) throw new Error("Couldn't save to Google Drive.");
}
