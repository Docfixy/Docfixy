import { createFileRoute } from "@tanstack/react-router";
import type { UsePath } from "@/lib/usePages";
import { UseLanding, useHead } from "@/components/UseLanding";

const PATH: UsePath = "/compress-pdf-for-job-applications";

export const Route = createFileRoute("/compress-pdf-for-job-applications")({
  staticData: { sitemap: true },
  head: () => useHead(PATH),
  component: () => <UseLanding path={PATH} />,
});
