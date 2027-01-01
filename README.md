# furma.tech

The showcase of Furma's own products: games, tools and civic tech, built by an
Estonian OÜ with no outside money. Next.js App Router, React, Tailwind, on
Cloudflare Workers.

```bash
pnpm install
pnpm dev        # http://127.0.0.1:3080
```

[AGENTS.md](AGENTS.md) has the map, the gate and the rules.

- [PRODUCT-SPEC.md](PRODUCT-SPEC.md): who the site is for and what it must prove
- [DESIGN.md](DESIGN.md): the visual contract
- [ARCHITECTURE.md](ARCHITECTURE.md): how the parts fit

## Deploy

Furma reviews the site locally first. Do not publish it until they say so.

The site deploys to Cloudflare Workers as the `furma-tech` service with a
workers.dev address and no custom route. Build output lives in `.open-next/`
and is ignored by git and lint.

### Configuration

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SITE_ORIGIN` | Public https origin of the deployed Worker, for example `https://furma-tech.<account>.workers.dev`. It must be an origin only: no credentials, path, query, fragment or loopback host. A trailing slash is normalized away. |

Set the variable for the build so metadata, JSON-LD, `robots.txt`, the sitemap,
the QArt sample and client bundles name the real site:

```bash
export NEXT_PUBLIC_SITE_ORIGIN="https://furma-tech.<account>.workers.dev"
```

Without the variable an ordinary `pnpm build` and `pnpm dev` still work: the
layout omits `metadataBase` and JSON-LD, robots omits the sitemap and host
lines, the sitemap is empty, preview images and downloaded try-packet links
stay root-relative, and no page emits `https://furma.tech`.

### Check and publish

`pnpm deploy:check` needs no login. It validates the origin, builds the Worker,
runs a dry deploy and fails when the compressed Worker passes **3 MiB**, the
Workers Free plan limit, or when the size record is missing.
`pnpm deploy:site` runs that check and then publishes.

### Authentication for publish

To publish, authenticate Wrangler once with an interactive login:

```bash
pnpm exec wrangler login
```

or provide a Cloudflare API token with Workers Scripts edit permission in the
environment (and `CLOUDFLARE_ACCOUNT_ID` when the token can see more than one
account):

```bash
export CLOUDFLARE_API_TOKEN="<token>"
export CLOUDFLARE_ACCOUNT_ID="<account-id>"
pnpm deploy:site
```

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

5 submissions a minute for each email address and 15 for each caller. Excess
attempts get the rate-limit copy. Outside the Worker the window lives in memory;
inside it, Cloudflare's rate-limit bindings count per location, so the limit is
approximate.

`src/lib/contact-provider.ts` is the source of truth for the boundary;
`src/lib/server-actions.ts` wires it into the forms.

## License

Proprietary. Furma.tech OÜ.
