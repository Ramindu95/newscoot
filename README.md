# newscoot

Next.js news site. Supabase hosts the Postgres database, Cloudflare Workers hosts the site, and GitHub deploys `main` automatically.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run db:migrate
npm run db:seed
# Set private ADMIN_EMAIL and ADMIN_PASSWORD in .env.local, then:
npm run db:admin:create
npm run dev        # http://localhost:3000
```

For local Postgres, `DATABASE_URL` can point at a database on this machine:

```sql
CREATE ROLE dailykeeper_app LOGIN PASSWORD 'set-a-private-password';
CREATE DATABASE dailykeeper OWNER dailykeeper_app;
```

`DATABASE_URL=postgresql://dailykeeper_app:your-password@127.0.0.1:5432/dailykeeper`

For Supabase, copy the **session pooler** URI (host `pooler.supabase.com`, port **5432**) into `DATABASE_URL`. Keep `?sslmode=require`. Do not use the transaction pooler on port 6543; migrations need a session lock.

`npm run db:migrate` creates the tables. `npm run db:seed` loads sample stories and can be run again without overwriting them. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before `npm run db:admin:create`. The password is hashed before it is stored.

## Deploy

Production uses three accounts:

1. **Supabase** — Postgres. Copy the session pooler URI and the direct URI from Dashboard → Connect.
2. **Cloudflare** — Workers, plus a token that can edit Workers and Hyperdrive. Copy the account id from the Workers overview.
3. **GitHub** — this repo, `Ramindu95/newscoot`. A push to `main` runs `.github/workflows/deploy.yml`.

In GitHub → Settings → Secrets and variables → Actions, add:

| Secret | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token with Workers and Hyperdrive edit access |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account id |
| `DATABASE_URL` | Supabase session pooler URI, port 5432 |
| `SUPABASE_DIRECT_URL` | Supabase direct URI, used to create Hyperdrive |
| `NEXT_PUBLIC_SITE_URL` | Public site URL, such as `https://newscoot.your-domain.com` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Contact address shown on the site and where contact-form messages are emailed (default `info@newscoot.com`) |
| `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` | Optional Search Console and Bing verification codes (set as build variables) |
| `HYPERDRIVE_ID` | Optional. Leave empty on the first deploy; the action creates a Hyperdrive named `newscoot` and you can save its id afterwards |

The action migrates the database, stores `DATABASE_URL` as a Worker secret, connects Hyperdrive to Supabase, and deploys the Worker named `newscoot`. Pull requests run the tests and typecheck only.

Local `npm run dev` keeps using `.env.local`. `npm run deploy` is the same Cloudflare build the action runs, and it needs Node.js 22 because Wrangler requires it. Node 20 is enough for `npm run dev`.

Prefer the GitHub Action as the deploy path. If you also use Cloudflare Workers Builds, set:

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Deploy command | `npm run cf:upload` |
| Variable `HYPERDRIVE_ID` | Hyperdrive config id |
| Secret `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` | Same value as `DATABASE_URL` (session pooler) |
| Secret `DATABASE_URL` | Session pooler URI |

`npm run cf:upload` injects the Hyperdrive local connection string OpenNext requires during `getPlatformProxy`. Using bare `npx opennextjs-cloudflare deploy` fails without that env var.

## Pages

| Route | What it is |
|---|---|
| `/` | Home: lead story, Today timeline, latest, most read, newsletter |
| `/news` `/sport` `/business` `/crypto` `/blog` | Section pages |
| `/article/[slug]` | Article: breadcrumbs, byline, share, table of contents, ad slots, sources, tags, previous/next, related, reading progress |
| `/tag/[tag]`, `/author/[author]` | Topic and author pages |
| `/search?q=` | Search |
| `/admin` | Protected editorial workspace for stories, sections and media |
| `/about` `/editorial-policy` `/contact` `/privacy` `/terms` | Static pages (`/contact` has a message form that saves to `contact_messages` and emails the contact address when SMTP is set) |
| `/feed.xml`, `/sitemap.xml`, `/robots.txt`, `/ads.txt` | RSS, SEO and ad basics |

Site-wide: Developing strip, dark/light toggle (saved), cookie-consent banner
(choice saved in localStorage as `cookie-consent`), 404 page.

## Structure

- `src/lib/data.ts`: sample content and shared story types/helpers.
- `src/lib/public-data.ts`: published content and taxonomy queries used by public pages.
- `src/lib/db.ts`: PostgreSQL connection. Local Node uses `DATABASE_URL`. The Cloudflare Worker uses Hyperdrive, then the Worker secret.
- `database/migrations/`: versioned PostgreSQL schema migrations. The same files run against Supabase.
- `src/lib/pages.ts`: text of the static pages.
- `src/lib/site.ts`: site name, URL and contact email (from `.env.local`).
- `src/components/`: shared UI.

Story, section, search, feed, and sitemap data is read from Postgres. Admin edits, uploaded media, sessions, and newsletter signups are stored there too. On Cloudflare, Hyperdrive pools those connections to Supabase. Newsletter confirmation email still needs an email provider.

## Next steps

1. Configure email confirmation delivery for newsletter signups.
2. Add licensed images and optimize delivery with `next/image`.
3. Add the AdSense script and the `ads.txt` line, loaded only when
   `localStorage["cookie-consent"] === "all"` for visitors who must consent.
4. Add analytics and increment real view counts for "Most read".
5. Add reader accounts, bookmarks, and moderated comments.
