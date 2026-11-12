import { createFileRoute } from "@tanstack/react-router";
import type { SizePath } from "@/lib/sizePages";
import { SizeLanding, sizeHead } from "@/components/SizeLanding";

const PATH: SizePath = "/compress-pdf-to-1mb";

export const Route = createFileRoute("/compress-pdf-to-1mb")({
  staticData: { sitemap: true },
  head: () => sizeHead(PATH),
  component: () => <SizeLanding path={PATH} />,
});
