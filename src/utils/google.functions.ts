import { createServerFn } from "@tanstack/react-start";

// Returns only browser-safe Google values (API key + OAuth client ID are public by design).
// The OAuth client secret is never sent to the browser.
export const getGoogleConfig = createServerFn({ method: "GET" }).handler(async () => ({
  apiKey: process.env["GOOGLE_API_KEY"] ?? "",
  clientId: process.env["GOOGLE_OAUTH_CLIENT_ID"] ?? "",
  appId: "818019506025",
}));
