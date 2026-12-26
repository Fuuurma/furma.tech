# Furma.tech

**Bootstrapped studio building games, tools, and civic tech.**

- **In beta** — Tic-Tac-Toe, Gambit Deck
- **In development** — Pond, QArt, Renfe
- **Prototype** — Bloxs
- **0% VC** | Estonian OÜ

---

## Stack

Next.js 16.4.6 (App Router) | React 19.2 | TypeScript (strict) | Tailwind CSS v4 | Zod | Base UI | Lucide

---

## Getting Started

```bash
pnpm install
pnpm dev
```

Open [http://127.0.0.1:3080](http://127.0.0.1:3080)

---

## Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start dev server (Turbopack enabled) |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm lint` | ESLint check |
| `pnpm test` | node:test contract suites in `tests/` |
| `pnpm test:smoke` | Runtime smoke gate (needs `pnpm start` on :3080) |
| `pnpm deploy:check` | Build the Cloudflare Worker and verify origin + 3 MB compressed size limit |
| `pnpm deploy:site` | Run the check, then deploy the site to Cloudflare Workers (`furma-tech`) |

## Deploy

The site deploys to Cloudflare Workers as `furma-tech` with a workers.dev
address and no custom route. Set `NEXT_PUBLIC_SITE_ORIGIN` to that public
https origin, then run `pnpm deploy:site`. The check fails when the variable is
missing, not https, or loopback, or when the compressed Worker exceeds the
3 MB Workers Free limit; no page claims `https://furma.tech` unless the
variable says so.

---

## Contact provider

The contact form (`/#contact`) submits through a durable
provider boundary. A submission is reported as sent — and a receipt id is
shown — only when the provider durably records it and returns the
acknowledgment contract below. Until a provider is configured, every
submission fails closed with the same truthful retry copy.

### Configuration

| Variable | Description |
|----------|-------------|
| `CONTACT_PROVIDER_URL` | HTTPS endpoint that durably records the submission. Required to enable delivery; absent or invalid means every submission fails closed. |
| `CONTACT_PROVIDER_TOKEN` | Optional bearer token sent to the endpoint as `Authorization: Bearer …`. |

### Acknowledgment contract

The provider must answer `2xx` with a JSON body matching one of these shapes:

- Canonical: `{ "acknowledged": true }` — an optional `reference` string may be included.
- Legacy: `{ "ok": true, "reference": "<id>" }` or `{ "ok": true, "id": "<id>" }` — the `reference`/`id` is required.

Any shape may additionally carry `"duplicate": true` — a real boolean, not a
string or a number — when the provider collapsed a repeated send into the
earlier record (see Idempotency below). The boundary forwards that flag and
nothing else.

Any other 2xx — an empty body, HTML, `{ "status": "received" }`, or a bare
`{ "ok": true }` with no reference — is rejected as
`provider-acknowledgment-missing`, so a misconfigured webhook that only echoes
200 OK can never make the UI claim success while the message is lost.

### Idempotency

Every send derives a deterministic key — the SHA-256 digest of the channel,
the trimmed lowercased email, the subject, the interest and the normalized
message, defined in `src/lib/contact-idempotency.ts` — and sends it twice:
as the `idempotency-key` request header and as the `idempotencyKey` body
field, always the same value. `name` and `submittedAt` are not part of the
key, so resending the same letter after a timeout produces the same key.

Collapsing a repeated key into one record is the provider's obligation; the
site never deduplicates on its own and never claims a duplicate unless the
provider says so. When the acknowledgment carries `"duplicate": true`, the
result surfaces `duplicate: true` alongside the reference.

### Fail-closed behavior

The boundary reasons — `not-configured`, `provider-status-*`,
`provider-acknowledgment-missing`, `provider-unreachable` — never reach the
visitor. On any of them the form surfaces the same copy pointing at direct
mail:

> "We couldn't record your message right now. Email hello@furma.tech
> directly and we'll reply within 48 hours."

Success is returned only on a contract acknowledgment, and a receipt /
`messageId` is shown only when the provider itself returns a
reference — never fabricated.

### Failure signal

Whenever a contact submission fails closed at the provider boundary, the
server emits exactly one structured log line with event
`contact_submit_failed`. The logged JSON shape is
`{ "event": "contact_submit_failed", "channel": "contact", "reason": "<code>", "at": "<ISO timestamp>" }`
— fields `event`, `channel`, `reason` and `at`.

The `reason` is a bounded code, one of: `not-configured`,
`provider-timeout`, `provider-status-<code>` (for example
`provider-status-503`), `provider-acknowledgment-missing`,
`provider-unreachable`, or `unknown` for anything else. No visitor name,
email, message, subject, interest, IP or receipt is included, and arbitrary
provider error text is never echoed. The studio can search or alert on the
`contact_submit_failed` event in server runtime logs to notice when contact
sends are failing.

### Rate limits

Submissions are throttled over a 60-second sliding window: 5 per minute per
email address and 15 per minute per caller (network origin). Excess attempts
get the rate-limit copy, not a submission.

`src/lib/contact-provider.ts` is the source of truth for the boundary;
`src/lib/server-actions.ts` wires it into the forms.

---

## Project Structure

```
src/
├── app/                    # App Router pages
│   ├── layout.tsx         # Root layout (fonts, theme, metadata)
│   ├── globals.css         # Tailwind v4 config + CSS variables
│   └── [route]/page.tsx   # Route pages
├── components/
│   ├── ui/                # Primitive UI components
│   └── *.tsx              # Shared components
├── lib/
│   ├── utils.ts           # cn() utility
│   ├── metadata.ts        # SEO metadata
│   ├── schemas.ts         # Zod validation
│   └── server-actions.ts # Server actions
└── hooks/                # Custom React hooks
```

---

## Design System

- **Colors**: Semantic CSS variables (`--color-primary`, `--color-secondary`, etc.) + grey scale (`--color-grey-50` through `--color-grey-900`)
- **Fonts**: Instrument Sans (sans), Cormorant (serif), JetBrains Mono (mono)
- **Animations**: `.animate-fade-up`, `.animate-ticker`, `.reveal` (scroll-triggered)
- **Effects**: `.glass`, `.hover-lift`, `.card-hover`

See `AGENTS.md` for full guidelines.

---

## Key Pages

| Route | Description |
|-------|-------------|
| `/` | Fullscreen studio home |
| `/portfolio` | Editorial project list |
| `/portfolio/[project]` | Case study pages |
| `/privacy` | Privacy policy |
| `/brand` | Brand assets (noindex) |
| `/showcase` | Product films index |
| `/v2` | Alternate "Workshop" UI concept (noindex) |

Contact lives on the home experience at `/#contact`.

---

## License

Proprietary — Furma.tech OÜ
