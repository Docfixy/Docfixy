import { describe, expect, it } from "vitest";
import { getRouter } from "@/router";
import { sitemapStaticPaths, sitemapXML } from "@/lib/sitemap";

describe("Public sitemap", () => {
  it("includes only DocFixy's discoverable pages, not accounts, auth or payment endpoints", () => {
    expect(sitemapStaticPaths(getRouter())).toEqual(["/", "/batch", "/compress-pdf-for-common-app", "/compress-pdf-for-government-forms", "/compress-pdf-for-irs", "/compress-pdf-for-job-applications", "/compress-pdf-for-school-applications", "/compress-pdf-for-uscis", "/compress-pdf-to-10mb", "/compress-pdf-to-1mb", "/compress-pdf-to-200kb", "/compress-pdf-to-2mb", "/compress-pdf-to-500kb", "/compress-pdf-to-5mb", "/pdf-upload-limits", "/privacy", "/terms"]);
  });
  it("uses the public domain without inventing modification dates", () => {
    const xml = sitemapXML("https://docfixy.com", [{ path: "/" }, { path: "/batch" }]);
    expect(xml).toContain("<loc>https://docfixy.com/</loc>");
    expect(xml).toContain("<loc>https://docfixy.com/batch</loc>");
    expect(xml).not.toContain("<lastmod>");
  });
});