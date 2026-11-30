# Sanity Schema for Local Brand Builder Blog

These schema definitions should be added to the Sanity Studio project.
The Studio can be set up at any time using:

```bash
npm create sanity@latest -- --project re56mmzb --dataset production --template clean --typescript
```

Then copy the schema files from this folder into the studio's `schemaTypes/` directory.

## Content Types

1. **post** - Blog posts
2. **category** - Post categories
3. **author** - Post authors

## Workflow

1. Vikki drafts posts in Sanity Studio
2. Trevor approves in Studio (publish button)
3. Publish triggers a Cloudflare Pages rebuild webhook
4. New post appears on localbrandbuilder.com/blog

## Webhook (set up in Sanity dashboard)

- URL: Cloudflare Pages deploy hook URL (get from Cloudflare dashboard → localbrandbuilder-website → Settings → Build → Deploy hooks)
- Trigger: On publish
- Filter: `_type == "post"`
