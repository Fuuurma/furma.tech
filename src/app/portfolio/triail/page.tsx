import type { Metadata } from "next";
import localFont from "next/font/local";
import { PeekPage } from "@/components/peek/PeekPage";
import { JudgeScene } from "@/components/peek/scenes/JudgeScene";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("triail");

const jakartaDisplay = localFont({
  src: "../../fonts/peek/jakarta.woff2",
  variable: "--peek-display",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/triail" },
  title: "Triail — Which AI Gets Your Questions Right | Furma.tech",
  description:
    "Triail is in development: write the questions you need AI to get right, test the setups you already use, and grade the answers side by side.",
  openGraph: {
    title: "Triail",
    description:
      "Write the questions you need answered correctly and see which AI gets them right. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Triail",
        subtitle: "Questions into benchmarks",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Triail",
    description:
      "Write the questions you need answered correctly and see which AI gets them right. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Triail",
        subtitle: "Questions into benchmarks",
        variant: "product",
      }),
    ],
  },
};

export default function Page() {
  return (
    <PeekPage
      projectId="triail"
      line="Test AI on the questions you care about."
      state="You can write a test and compare answers on our machines. Hosting comes next."
      fontClassName={jakartaDisplay.variable}
    >
      <JudgeScene />
    </PeekPage>
  );
}
