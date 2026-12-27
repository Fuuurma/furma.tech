import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { getOgImageUrl, STUDIO_WHO_WE_ARE } from "@/lib/metadata";

export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy Policy — Furma.tech",
  description: "Privacy policy for Furma.tech - how we handle your data.",
  openGraph: {
    title: "Privacy Policy — Furma.tech",
    description: "Privacy policy for Furma.tech - how we handle your data.",
    images: [
      getOgImageUrl({
        title: "Privacy",
        subtitle: "What this site collects.",
        variant: "route" as "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy — Furma.tech",
    description: "Privacy policy for Furma.tech - how we handle your data.",
    images: [
      getOgImageUrl({
        title: "Privacy",
        subtitle: "What this site collects.",
        variant: "route" as "product",
      }),
    ],
  },
};

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="plastic-headline text-[clamp(22px,3vw,28px)] mb-4">
      {children}
    </h2>
  );
}

function Body({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-sans text-body leading-relaxed text-foreground/65 mb-6">
      {children}
    </p>
  );
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <PageHeader
        label="Legal"
        title="Privacy policy"
        description="What the furma.tech studio site collects, what it does with it, and how to ask about it."
      >
        <p className="plastic-label">Last updated · December 2026</p>
      </PageHeader>

      <section className="px-6 md:px-12 py-16 md:py-20 border-b border-foreground/10">
        <div className="max-w-[1280px] mx-auto grid grid-cols-12 gap-x-0 gap-y-8 md:gap-x-8">
          <div className="col-span-12 md:col-span-8 md:col-start-4 lg:col-start-5 space-y-14">
            <ScrollReveal>
              <div className="border border-foreground/10 p-6 bg-foreground/[0.02]">
                <p className="font-mono text-small leading-relaxed text-foreground/70 m-0">
                  <span className="text-foreground font-semibold">TL;DR — </span>
                  This notice covers the furma.tech studio site. Writing to the
                  studio sends your name, your email address, your message,
                  which product you were writing about (&quot;all&quot; when it
                  was not one), a fixed subject label and the time you sent it
                  to the contact provider the studio has configured, and to
                  nowhere else. Your light or dark preference stays in your own
                  browser. The site measures how it is used and how fast it
                  loads.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal>
              <div>
                <SectionHeading>1. Who we are</SectionHeading>
                <Body>
                  Furma.tech OÜ is a digital studio operating as an Estonian
                  company (e-Residency). {STUDIO_WHO_WE_ARE}
                </Body>
                <p className="font-mono text-small text-foreground/65">
                  Contact:{" "}
                  <Link
                    href="mailto:hello@furma.tech"
                    className="text-foreground border-b border-foreground/25 hover:border-foreground"
                  >
                    hello@furma.tech
                  </Link>
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal>
              <div>
                <SectionHeading>2. What this notice covers</SectionHeading>
                <Body>
                  This notice covers the furma.tech studio site: the pages you
                  are reading now, and the contact form on them. Some of the
                  studio&apos;s products live on their own addresses. Those are
                  separate destinations with their own privacy notices, and
                  this page does not speak for them.
                </Body>
              </div>
            </ScrollReveal>

            <ScrollReveal>
              <div>
                <SectionHeading>3. What your letter sends</SectionHeading>
                <Body>The contact form sends six things:</Body>
                <ul className="grid grid-cols-1 gap-px bg-foreground/10 border border-foreground/10 list-none p-0 m-0 mb-6">
                  <li className="bg-background p-5">
                    <p className="font-sans text-body font-semibold mb-1">
                      Name
                    </p>
                    <p className="font-sans text-small text-foreground/65 leading-relaxed">
                      Who is writing.
                    </p>
                  </li>
                  <li className="bg-background p-5">
                    <p className="font-sans text-body font-semibold mb-1">
                      Email address
                    </p>
                    <p className="font-sans text-small text-foreground/65 leading-relaxed">
                      Where the reply should go.
                    </p>
                  </li>
                  <li className="bg-background p-5">
                    <p className="font-sans text-body font-semibold mb-1">
                      Message
                    </p>
                    <p className="font-sans text-small text-foreground/65 leading-relaxed">
                      What you want to say.
                    </p>
                  </li>
                  <li className="bg-background p-5">
                    <p className="font-sans text-body font-semibold mb-1">
                      Product interest
                    </p>
                    <p className="font-sans text-small text-foreground/65 leading-relaxed">
                      Which product you were writing about, or &quot;all&quot;
                      when the letter is not about one product.
                    </p>
                  </li>
                  <li className="bg-background p-5">
                    <p className="font-sans text-body font-semibold mb-1">
                      Subject
                    </p>
                    <p className="font-sans text-small text-foreground/65 leading-relaxed">
                      A fixed label the form sets itself — &quot;general&quot; —
                      never something you type.
                    </p>
                  </li>
                  <li className="bg-background p-5">
                    <p className="font-sans text-body font-semibold mb-1">
                      Submission time
                    </p>
                    <p className="font-sans text-small text-foreground/65 leading-relaxed">
                      When the letter was sent.
                    </p>
                  </li>
                </ul>
                <Body>
                  The studio reads them to handle your enquiry and to reply to
                  the address you gave. On this site they are used for that and
                  for the two limits described below, and for nothing else. The
                  form asks three questions — who is writing, where to write
                  back, what are we making — and it has no company field and no
                  newsletter box.
                </Body>
              </div>
            </ScrollReveal>

            <ScrollReveal>
              <div>
                <SectionHeading>4. Where your letter goes</SectionHeading>
                <Body>
                  The form does not deliver mail itself. Your submission is
                  sent by this site&apos;s server to the contact delivery
                  provider the studio has configured for the site: the
                  endpoint that records your message so the studio can read
                  it and answer it. The form only reports that your message
                  was sent when that provider confirms it recorded the
                  message. Otherwise it says so, and points you at the email
                  address above. Write to us if you want to know which
                  provider is configured at the time.
                </Body>
              </div>
            </ScrollReveal>

            <ScrollReveal>
              <div>
                <SectionHeading>5. Limiting abuse</SectionHeading>
                <Body>
                  Submissions are rate-limited, so the form cannot be used to
                  send spam. Two limits run on every submission: one on the
                  email address you write from, and one on the origin of the
                  request, which is the network address the browser connects
                  from. Both are checked before anything is recorded, and a
                  refused attempt is answered with a note telling you to write
                  to hello@furma.tech instead.
                </Body>
              </div>
            </ScrollReveal>

            <ScrollReveal>
              <div>
                <SectionHeading>6. How the site measures itself</SectionHeading>
                <Body>
                  The site measures custom events when on-page actions happen — for
                  example a download, a copy, a contact-form submission, or a
                  bring-your-own check&apos;s verdict kind. Each event records that
                  an action occurred, with small non-content details such as the
                  product it concerned, a count, or a verdict. They never carry
                  visitor-typed content (no note text, no typed times, no letter
                  text). Two Vercel integrations run on every page of this site.
                </Body>
                <ul className="grid grid-cols-1 gap-px bg-foreground/10 border border-foreground/10 list-none p-0 m-0 mb-6">
                  <li className="bg-background p-5">
                    <p className="font-sans text-body font-semibold mb-1">
                      Vercel Web Analytics
                    </p>
                    <p className="font-sans text-small text-foreground/65 leading-relaxed">
                      Counts visits and page views, so the studio can see which
                      pages are read and which are not.
                    </p>
                  </li>
                  <li className="bg-background p-5">
                    <p className="font-sans text-body font-semibold mb-1">
                      Vercel Speed Insights
                    </p>
                    <p className="font-sans text-small text-foreground/65 leading-relaxed">
                      Measures how fast the pages load, so the studio can work
                      on what is slow.
                    </p>
                  </li>
                </ul>
                <Body>
                  Your light or dark preference is stored locally in your
                  browser, so the site keeps it between visits. It is not sent
                  to the studio, and it says nothing about who you are.
                </Body>
              </div>
            </ScrollReveal>

            <ScrollReveal>
              <div>
                <SectionHeading>7. Questions about your data</SectionHeading>
                <Body>
                  Ask. Write to hello@furma.tech and we will answer: what we
                  hold about you, correct anything that is wrong, or delete
                  it on request. The contact form on the home page reaches
                  the same address.
                </Body>
              </div>
            </ScrollReveal>

            <ScrollReveal>
              <div>
                <SectionHeading>8. Changes to this notice</SectionHeading>
                <Body>
                  We update this page when the site changes what it collects.
                  The date at the top says when it last changed.
                </Body>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      <section className="px-6 md:px-12 py-16 md:py-20">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center gap-6">
          <Link href="/#contact" className="plastic-cta motion-link">
            Questions? Contact us
            <ArrowRight className="w-3 h-3" aria-hidden />
          </Link>
          <Link
            href="/"
            className="plastic-label motion-link-subtle hover:text-foreground"
          >
            Back to home
          </Link>
        </div>
      </section>
    </div>
  );
}
