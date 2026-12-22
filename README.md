# Alpha Ministries International

The website for [alphaministriesinternational.org](https://www.alphaministriesinternational.org/), running on Cloudflare:

- **Worker** (`src/`) renders every page.
- **D1** (`alpha-ministries`) holds content, form submissions and redirects.
- **R2** (`alpha-ministries-media`) holds photos, icons and fonts, served from `/media/`.

## Addresses must not change

Printed QR codes point at `/sponsor-a-student/<slug>`. Never edit the `slug` of a student in the database, and never rename that path.

## Privacy

This repository is public. Student records and photos, form submissions, and database exports live only in Cloudflare. Don't commit them.

## Working on it

```sh
npm install
npx wrangler d1 migrations apply alpha-ministries --local
npm run dev      # local copy (its database starts empty)
npm run check    # types
npm test
npm run deploy
```

- `src/templates/` is the HTML; the syntax is described in `src/template.ts`. Files starting with `_` are shared.
- `src/pages.ts` maps addresses to templates and data.
- `src/static/` is the stylesheet and scripts, served from `/assets/`. The `webflow.*` files run the menus, sliders and animations.

## Everyday tasks

New form submissions are emailed to `ALERT_TO` in `wrangler.jsonc`, with a blind copy to the `ALERT_BCC` secret (`npx wrangler secret put ALERT_BCC`). Replying to an alert answers the person who filled in the form.

Read recent form submissions:

```sh
npx wrangler d1 execute alpha-ministries --remote \
  --command "SELECT created_on, form, data FROM form_submissions ORDER BY created_on DESC LIMIT 20"
```

Add a redirect:

```sh
npx wrangler d1 execute alpha-ministries --remote \
  --command "INSERT INTO redirects (path, target) VALUES ('/old-page', '/new-page')"
```
