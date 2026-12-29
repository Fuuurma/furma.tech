import type { Metadata } from "next";
import localFont from "next/font/local";
import { PeekPage } from "@/components/peek/PeekPage";
import { BurnScene } from "@/components/peek/scenes/BurnScene";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("burned");

const anybodyDisplay = localFont({
  src: "../../fonts/peek/anybody.woff2",
  variable: "--peek-display",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
  display: "swap",
});

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/burned" },
  title: "Burned — Your Year with AI | Furma.tech",
  description:
    "Burned is in development: paste one prompt into the coding agent you use and see every AI tool, plan and model of your year. Nothing is uploaded.",
  openGraph: {
    title: "Burned",
    description:
      "Your whole year with AI in one place, read on your own computer. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Burned",
        subtitle: "Your year with AI",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Burned",
    description:
      "Your whole year with AI in one place, read on your own computer. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Burned",
        subtitle: "Your year with AI",
        variant: "product",
      }),
    ],
  },
};

export default function Page() {
  return (
    <PeekPage
      projectId="burned"
      line="Your year with AI, read on your own computer."
      state="It works on our machines. Putting it online is what is left."
      fontClassName={anybodyDisplay.variable}
    >
      <BurnScene />
    </PeekPage>
  );
}
