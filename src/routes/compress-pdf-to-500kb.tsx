import { createFileRoute } from "@tanstack/react-router";
import { SizeLanding, sizeHead } from "@/components/SizeLanding";

const PATH = "/compress-pdf-to-500kb";

export const Route = createFileRoute("/compress-pdf-to-500kb")({
  staticData: { sitemap: true },
  head: () => sizeHead(PATH),
  component: () => <SizeLanding path={PATH} />,
});
