# Deploying Reborn

## Cloudflare (live)

Reborn runs entirely on Cloudflare, in the account that holds the `iamreborn.app` zone
(Workers Paid plan):

| Piece | Where | What it is |
|---|---|---|
| Website | https://iamreborn.app (`www` redirects) | `web/`, Next.js on Workers via OpenNext. Pages are cached in R2 (`reborn-next-cache`) and refreshed every 10 minutes |
| API | https://api.iamreborn.app | `api-worker/`, a TypeScript Worker (Hono) with the same endpoints as the Go API |
| Database | D1 `reborn` (western Europe) | Schema in `api-worker/migrations/`; full-text search with FTS5 |
| Meaning search | Vectorize `reborn-cards` + Workers AI (`@cf/baai/bge-m3`) | Card embeddings, filtered by topic |
| Media | https://media.iamreborn.app | R2 bucket `reborn-media` (audio, pictures, explainer videos) |
| Email | Cloudflare Email Sending from `hello@iamreborn.app` | Welcome, password reset and password changed emails |

### Deploying

`.github/workflows/deploy.yml` deploys on every push to `main`: the API when `api-worker/` or
`content/` changes (applying new D1 migrations, reloading the card library and embedding new
cards), then the website when `web/` changes. It needs the repository secret
`CLOUDFLARE_API_TOKEN` (the "Reborn Token": Workers, D1, Vectorize, Workers AI, R2, DNS and Email
Sending on the iamreborn.app account). Without it the workflow skips.

By hand, from `api-worker/`:

```sh
export CLOUDFLARE_API_TOKEN=...
npx wrangler d1 migrations apply reborn --remote
npm run seed:sql > seed.sql && npx wrangler d1 execute reborn --remote --yes --file seed.sql
npm run embed          # embeds cards that are new or changed
npm run deploy
```

then `npm run deploy` in `web/` (see `web/README.md`). Deploy the API first: the website build
prerenders pages from the live API.

Secrets: the API's `JWT_SECRET` is set with `wrangler secret put JWT_SECRET` (changing it signs
everyone out). Payments, Reborn AI (OpenAI), the guide (Anthropic) and push notifications are not
connected on Cloudflare yet; those endpoints answer `*_unavailable` as the Go API did without keys.

Costs on Workers Paid ($5/month, already paid): D1, Vectorize, Workers AI embeddings, R2 and email
all fit in the included amounts at today's size. Link-preview pictures use Cloudflare Images
transformations: 5,000 a month are included, then $0.50 per 1,000.

## Android test APK

Release builds point at `https://api.iamreborn.app` and `https://iamreborn.app` by default
(`app/lib/src/api/api_client.dart`); pass `--dart-define=API_BASE_URL=...` and
`--dart-define=WEB_BASE_URL=...` to build against another server. See
`app/android/PLAY_RELEASE.md` for Play Store builds.

## Your own server

The original Go API (`backend/`) still works on Postgres. On any machine with Docker (for example a VPS), the repo's `docker-compose.yml` runs the
full stack, including Kokoro for Reborn AI's voice:

```sh
cp .env.example .env    # then fill it in
docker compose up -d --build
docker compose run --rm seed
```

Put a reverse proxy with HTTPS (Caddy is the shortest) in front of ports 3000 and 8080, and
build the web image with `NEXT_PUBLIC_API_URL` set to the public API URL.
