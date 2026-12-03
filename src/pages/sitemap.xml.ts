/**
 * GET /sitemap.xml: sitemap for search engines (Google, Bing).
 *
 * Built on each request (not at build time) so new Printify products show up
 * without redeploying. Product data comes from the cached getProducts() in
 * src/lib/printify.ts, so this doesn't add Printify calls.
 *
 * Left out on purpose: /cart, /checkout/*, /api/*, and /shop?type=... filter URLs
 * (same products as /shop, so they'd only be duplicates).
 * Static pages (about, policies) use a trailing slash because they're static folders
 * on Cloudflare, which redirects /about to /about/ (sitemaps should list the final URL).
 */
import type { APIRoute } from 'astro';
import { getProducts } from '../lib/printify';

export const prerender = false;

const SITE_URL = 'https://pawndepot.shop';

const STATIC_PATHS = [
  '/',
  '/shop',
  '/about/',
  '/policies/shipping/',
  '/policies/returns/',
  '/policies/privacy/',
];

/** Escape the few characters that would break XML. */
function xmlEscape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export const GET: APIRoute = async () => {
  const paths = [...STATIC_PATHS];

  try {
    const products = await getProducts();
    for (const p of products) paths.push(`/product/${encodeURIComponent(p.id)}`);
  } catch (err) {
    // Printify down: still serve the static pages rather than an error.
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[sitemap] Failed to load products: ${message}`, err);
  }

  const urls = paths
    .map((path) => `  <url><loc>${xmlEscape(new URL(path, SITE_URL).href)}</loc></url>`)
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
