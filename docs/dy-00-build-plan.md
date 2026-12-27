# DealerYard: build plan

Version 1, 27 December 2026. Written against commit f657e2f (24 Nov 2026), the latest on GitHub.

## Decisions

| Question | Decision |
|---|---|
| Structure | One codebase and one Supabase database, two Vercel projects. ownercars.co.uk stays private-sellers-only; dealeryard.co.uk shows trade adverts only. |
| How a deployment knows its site | `NEXT_PUBLIC_SITE_ID`, set per Vercel project at build time (`lib/site/config.ts`). Never taken from the request host. Unset means OwnerCars, so the existing project needs no change. Unknown values stop the build. |
| Pricing | Free during launch. No Stripe work for dealers. |
| Stock input | Manual entry by registration (reusing the OwnerCars form), plus CSV bulk upload. No DMS feeds in v1. |
| Target | Any UK dealer. |
| Admin | One security dashboard and review queue, on OwnerCars, covering both sites. |
| Messaging | Shared by both sites. A new conversation can only start on the advert's own site. |

## Legal basics that shape the build

- A trader must not create the impression of being a private seller; that is one of the banned practices under Part 4, Chapter 1 of the Digital Markets, Competition and Consumers Act 2024 (in force since 6 April 2025). So OwnerCars refuses dealer accounts (done in DY-01), and every DealerYard advert shows the dealer's trading name and address.
- Advertised prices must include any compulsory charges (admin or preparation fees). The dealer advert form needs to say so, and the CSV template too.
- Fake dealers are a known fraud route, like the fake private Corolla seller in November. Every dealer is approved by hand before their stock can go live.

## Work orders, in dependency order

### DY-01 Site scope (branch `dealeryard/01-site-scope`, built)

- `lib/site/config.ts`: the two sites, `SITE_ID`, `SITE`, `ADMIN_SITE_URL`.
- Migration `20261227120000_dealeryard_step1_site_scope.sql`: `adverts.site`, `search_alerts.site`, `profiles.seller_type` (the old, unused `profiles.account_type` buyer/seller/both column is left untouched), private `dealer_profiles` table. **Run it before merging.** The code filters on `site`, and without the column and its column grant the OwnerCars browse page, homepage and advert pages would return nothing.
- Every adverts query either filters by site, sets it on insert, or carries a `// site-scope:` comment saying why it doesn't need to. Payment and Stripe paths are deliberately untouched. `npm run test:site` fails if a new adverts query has none of these.
- Create-draft refuses dealer accounts on OwnerCars, and on DealerYard refuses anything except an approved dealer.
- Search alerts are stored and matched per site.
- Hard-coded `https://www.ownercars.co.uk` links in emails and share tools now come from the site config. Admin and review links stay on OwnerCars.
- On OwnerCars the output is the same as before; `NEXT_PUBLIC_SITE_ID=dealeryard` builds with DealerYard canonicals.

### DY-02 Branding and shell

- A per-site header, footer, homepage, about, pricing, how-it-works, terms and privacy (OwnerCars copy says "No dealers", so DealerYard needs its own versions of every page that says it).
- Logo, favicon, social image and colours.
- Email sender per site: verify dealeryard.co.uk in Resend, using DNS records at IONOS, and add a per-site from address.
- Supabase Auth: add `https://www.dealeryard.co.uk/**` to the redirect allow-list. Auth emails come from one Supabase project, so set `site` in user metadata at sign-up and branch the email templates on it.
- Keep the DealerYard project `noindex` until DY-06 is live.

### DY-03 Dealer sign-up and approval

- Dealer registration: trading name, legal name, company number (optional for sole traders), address, phone and website.
- A Companies House lookup on the company number checks the company is active and its registered name matches (free API key).
- `seller_type = 'trade'` and `dealer_profiles.status = 'pending'` are set on the server.
- An approval queue on `/admin/security`, with approve and reject emails. Suspending a dealer pauses all their adverts.

### DY-04 Dealer adverts and stock manager

- The reg-lookup advert form with dealer wording, including a note that the price must include compulsory fees.
- A trader block on every advert: trading name, address, and phone and website if given.
- Dealers may include contact details in their messages (adjust the contact-details block for approved dealer senders). Buyer messages are still screened.
- A stock list with bulk pause, sold and delete. Vault hidden for dealers.
- A launch cap per dealer (suggest 50 live adverts) to limit abuse and photo storage while listing is free.

### DY-05 CSV upload

- A template with these columns: registration, mileage, price, description, and optional colour and body overrides.
- Upload shows a preview with errors per row before anything is saved, with a maximum of 100 rows per file.
- Each row runs the existing DVSA lookup (throttled) and creates a draft. Photos are added per car in the stock manager. No fetching of remote image URLs in v1, because of server-side request forgery risk and image rights.
- "Publish all ready" publishes every complete draft.

### DY-06 Public DealerYard

- Browse and advert pages with the trader block.
- A dealer page at `/dealer/[slug]` showing their stock.
- Search alerts, a sitemap, and JSON-LD with the dealer as the seller organisation.

### DY-07 Launch

- Create the second Vercel project and point the DNS (below).
- Register in Google Search Console and Bing Webmaster Tools.
- Review the business terms, then remove `noindex`.

## Infrastructure (Ben)

**Second Vercel project**, from the same repo and `main` branch:

- `NEXT_PUBLIC_SITE_ID=dealeryard`
- `NEXT_PUBLIC_SITE_URL=https://www.dealeryard.co.uk`
- The same Supabase URL, anon key and service key as OwnerCars.
- `RESEND_API_KEY`, `RECONFIRMATION_EMAIL_FROM` (a DealerYard address) and `CRON_SECRET`.
- No Stripe webhook is needed while listing is free.
- `vercel.json`'s daily cron then runs in both projects, and each handles only its own site's adverts.

**DNS at IONOS.** The registration stays at IONOS.

1. Add `dealeryard.co.uk` and `www.dealeryard.co.uk` to the Vercel project.
2. In IONOS DNS, set the A record for `@` and the CNAME for `www` to the values Vercel shows.
3. Delete IONOS's default parking A and AAAA records. A leftover AAAA record stops Vercel verifying the domain.
4. Keep any MX records if mail for the domain is hosted at IONOS.

## Open points

- The repo is still public (security audit item 11), so the dealer code will be too.
- The inbox shows a user's threads from both sites. That's fine while few people use both; revisit in DY-06.
- OwnerCars could later flag accounts that look like traders posing as private sellers (several cars from one account) and point them to DealerYard.
