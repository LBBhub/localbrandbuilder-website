import { createClient } from '@sanity/client';

/**
 * Sanity CMS client for blog content.
 *
 * Project: Local Brand Builder
 * Project ID: re56mmzb
 * Dataset: production (PRIVATE, so every request must send a token)
 *
 * SANITY_TOKEN is set as a secret build variable on the Cloudflare Pages project.
 * A read-only (Viewer) token is enough for this site.
 */
const nodeEnv = typeof process !== 'undefined' ? process.env : ({} as Record<string, string | undefined>);
const token: string | undefined = (import.meta as any).env?.SANITY_TOKEN || nodeEnv.SANITY_TOKEN;

// True for any production build (npm run build), which is what Cloudflare Pages runs.
// Local dev (astro dev) is not a production build, so it still works without a token.
const isProdBuild = Boolean((import.meta as any).env?.PROD);

if (isProdBuild && !token) {
  // Fail the build loudly. A silent empty result would publish a blog with no posts
  // and drop every post from the sitemap (this happened on 2026-12-08).
  throw new Error('SANITY_TOKEN is missing. The production dataset is private. Add it as a secret build variable in Cloudflare Pages.');
}

export const sanityClient = createClient({
  projectId: 're56mmzb',
  dataset: 'production',
  apiVersion: '2026-11-30',
  // Private datasets are read from the live API with a token. The CDN is not used.
  useCdn: false,
  token,
});

/**
 * The production dataset is shared by more than one client site. Each post has a `site` field
 * ("lbb", "awd", ...). This site reads only its own posts. Posts with no site set count as LBB,
 * so older posts keep working until they are labeled.
 */
const SITE_FILTER = '(site == "lbb" || !defined(site))';

/**
 * In a production build, a failed Sanity request must stop the build so the last good
 * deployment stays live. In local dev it logs and falls back so the dev server still works.
 */
function onSanityError(err: unknown, fallback: any) {
  if (isProdBuild) throw err;
  console.error('Sanity fetch error:', err);
  return fallback;
}

/**
 * Fetch all published blog posts, newest first.
 */
export async function getBlogPosts() {
  try {
    return await sanityClient.fetch(`
      *[_type == "post" && ${SITE_FILTER} && !(_id in path("drafts.**"))] | order(publishedAt desc) {
        _id,
        title,
        "slug": slug.current,
        publishedAt,
        excerpt,
        "category": category->title,
        "categorySlug": category->slug.current,
        "imageUrl": mainImage.asset->url,
        "author": author->name
      }
    `);
  } catch (err) {
    return onSanityError(err, []);
  }
}

/**
 * Fetch a single blog post by slug.
 */
export async function getPostBySlug(slug: string) {
  try {
    return await sanityClient.fetch(`
      *[_type == "post" && ${SITE_FILTER} && slug.current == $slug && !(_id in path("drafts.**"))][0] {
        _id,
        title,
        "slug": slug.current,
        publishedAt,
        excerpt,
        body,
        "faqs": faqs[]{ question, answer },
        "category": category->title,
        "categorySlug": category->slug.current,
        "imageUrl": mainImage.asset->url,
        "author": author->name,
        "authorBio": author->bio,
        "authorImage": author->image.asset->url
      }
    `, { slug });
  } catch (err) {
    return onSanityError(err, null);
  }
}

/**
 * Fetch all post slugs (for static generation).
 */
export async function getAllPostSlugs() {
  try {
    return await sanityClient.fetch(`
      *[_type == "post" && ${SITE_FILTER} && !(_id in path("drafts.**"))]{
        "slug": slug.current
      }
    `);
  } catch (err) {
    return onSanityError(err, []);
  }
}

/**
 * Fetch all categories.
 */
export async function getCategories() {
  try {
    return await sanityClient.fetch(`
      *[_type == "category"] | order(title asc) {
        _id,
        title,
        "slug": slug.current,
        description
      }
    `);
  } catch (err) {
    return onSanityError(err, []);
  }
}
