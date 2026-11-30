# LBB Website

The Local Brand Builder website. Built with [Astro](https://astro.build/), deployed on [Cloudflare Pages](https://pages.cloudflare.com/).

## Stack

- **Framework:** Astro (static output)
- **CMS:** Sanity (headless, for blog content)
- **Hosting:** Cloudflare Pages
- **Forms:** HighLevel API (CRM capture)

## Development

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # outputs to dist/
npm run preview    # preview the build
```

## Deployment

Push to `main` to auto-deploy via Cloudflare Pages.

**Build settings in Cloudflare:**
- Build command: `npm run build`
- Build output directory: `dist`

## Environment Variables

Set these in Cloudflare Pages dashboard (Settings > Environment variables):

| Variable | Description |
|---|---|
| `SANITY_PROJECT_ID` | Sanity project ID (for blog) |
| `SANITY_DATASET` | Sanity dataset name (usually `production`) |

## Pages

- `/` - Homepage (agency + Opportunity Saver CTA)
- `/about` - Founder story and mission
- `/blog` - Blog index (Sanity-powered when connected)
- `/opportunity-saver` - Opportunity Saver sales page
- `/cheat-sheet` - AI Cheat Sheet lead magnet landing page
