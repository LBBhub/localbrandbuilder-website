import { createClient } from '@sanity/client';

/**
 * Sanity CMS client for blog content.
 *
 * Project: Local Brand Builder
 * Project ID: re56mmzb
 * Dataset: production
 */
export const sanityClient = createClient({
  projectId: 're56mmzb',
  dataset: 'production',
  apiVersion: '2026-11-30',
  useCdn: true,
});

/**
 * Fetch all published blog posts, newest first.
 */
export async function getBlogPosts() {
  try {
    return await sanityClient.fetch(`
      *[_type == "post" && !(_id in path("drafts.**"))] | order(publishedAt desc) {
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
    console.error('Sanity fetch error:', err);
    return [];
  }
}

/**
 * Fetch a single blog post by slug.
 */
export async function getPostBySlug(slug: string) {
  try {
    return await sanityClient.fetch(`
      *[_type == "post" && slug.current == $slug && !(_id in path("drafts.**"))][0] {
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
    console.error('Sanity fetch error:', err);
    return null;
  }
}

/**
 * Fetch all post slugs (for static generation).
 */
export async function getAllPostSlugs() {
  try {
    return await sanityClient.fetch(`
      *[_type == "post" && !(_id in path("drafts.**"))]{
        "slug": slug.current
      }
    `);
  } catch (err) {
    console.error('Sanity fetch error:', err);
    return [];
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
    console.error('Sanity fetch error:', err);
    return [];
  }
}
