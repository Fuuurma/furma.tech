import type { Metadata } from "next";
import { PeekPage } from "@/components/peek/PeekPage";
import { WeighScene } from "@/components/peek/scenes/WeighScene";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("benxer");

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/benxer" },
  title: "Benxer — Find Your Best AI Model | Furma.tech",
  description:
    "Benxer is in development: AI models ranked from published benchmark results, with sources, cost per task and an index you can build yourself.",
  openGraph: {
    title: "Benxer",
    description:
      "One index of published benchmark results that you can reweigh around your own work. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Benxer",
        subtitle: "Find your best AI model",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Benxer",
    description:
      "One index of published benchmark results that you can reweigh around your own work. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Benxer",
        subtitle: "Find your best AI model",
        variant: "product",
      }),
    ],
  },
};

export default function Page() {
  return (
    <PeekPage
      projectId="benxer"
      line="The best AI depends on what you need."
      state="It runs today with real published results. It is not online yet."
    >
      <WeighScene />
    </PeekPage>
  );
}
