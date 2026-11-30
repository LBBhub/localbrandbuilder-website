import { createClient } from '@sanity/client';

/**
 * Sanity CMS client for blog content.
 *
 * Connect by setting these environment variables:
 *   SANITY_PROJECT_ID  – your Sanity project ID
 *   SANITY_DATASET     – usually "production"
 *
 * Until the Sanity project is created, the blog page
 * uses static placeholder content.
 */
export const sanityClient = createClient({
  projectId: import.meta.env.SANITY_PROJECT_ID || 'placeholder',
  dataset: import.meta.env.SANITY_DATASET || 'production',
  apiVersion: '2026-11-30',
  useCdn: true,
});

/**
 * Fetch all published blog posts, newest first.
 */
export async function getBlogPosts() {
  if (!import.meta.env.SANITY_PROJECT_ID) {
    return []; // Sanity not connected yet
  }

  return sanityClient.fetch(`
    *[_type == "post" && !(_id in path("drafts.**"))] | order(publishedAt desc) {
      _id,
      title,
      slug,
      publishedAt,
      excerpt,
      "category": category->title,
      "imageUrl": mainImage.asset->url
    }
  `);
}
