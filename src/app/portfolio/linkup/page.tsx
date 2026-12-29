import type { Metadata } from "next";
import { PeekPage } from "@/components/peek/PeekPage";
import { MeetScene } from "@/components/peek/scenes/MeetScene";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("linkup");

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/linkup" },
  title: "LinkUp — Strangers for a Second | Furma.tech",
  description:
    "LinkUp is in development: talk to a stranger or a small group by text, voice or video, with temporary names and an easy way out.",
  openGraph: {
    title: "LinkUp",
    description:
      "Talk to someone new by text, voice or video, without a public profile. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "LinkUp",
        subtitle: "Conversation rooms",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "LinkUp",
    description:
      "Talk to someone new by text, voice or video, without a public profile. In development.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "LinkUp",
        subtitle: "Conversation rooms",
        variant: "product",
      }),
    ],
  },
};

export default function Page() {
  return (
    <PeekPage
      projectId="linkup"
      line="Meet a stranger. Leave whenever you like."
      state="It works. It opens once we know how to keep people safe in it."
    >
      <MeetScene />
    </PeekPage>
  );
}
