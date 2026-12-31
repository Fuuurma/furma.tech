import type { Metadata } from "next";
import localFont from "next/font/local";
import { QArtOwnText } from "@/components/portfolio/QArtOwnText";
import { PeekPage } from "@/components/peek/PeekPage";
import { PaintScene } from "@/components/peek/scenes/PaintScene";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("qart");

const spaceGroteskDisplay = localFont({
  src: "../../fonts/peek/space-grotesk.woff2",
  variable: "--peek-display",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/qart" },
  title: "QArt — QR Studio | Furma.tech",
  description:
    "QArt's studio is open: a QR code stays machine-readable while its look is generated and art-directed.",
  openGraph: {
    title: "QArt — QR Studio",
    description:
      "A QR code stays scannable while its look is generated and art-directed. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "QArt",
        subtitle: "QR Studio",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "QArt — QR Studio",
    description:
      "A QR code stays scannable while its look is generated and art-directed. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "QArt",
        subtitle: "QR Studio",
        variant: "product",
      }),
    ],
  },
};

export default function Page() {
  return (
    <PeekPage
      projectId="qart"
      line="A painting you can scan."
      state="The studio is open. Accounts and change-after-print links are not hosted yet."
      fontClassName={spaceGroteskDisplay.variable}
      example={<QArtOwnText />}
      afterDoor={<QArtOwnText />}
    >
      <PaintScene />
    </PeekPage>
  );
}
