// One list of public, indexable routes. It drives both the sitemap and build-time prerendering.
// lastmod comes only from page-specific sources: the maintained date below for fixed pages,
// and each article's own `date` for blog posts. Never use the build or generation time.

import { SITE_URL } from "./schema";

export type ChangeFreq = "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";

export interface SitemapRoute {
  path: string;
  changefreq?: ChangeFreq;
  priority?: string;
  /** YYYY-MM-DD of the last significant content change of this page. */
  lastmod?: string;
}

export interface ArticleStamp {
  id: string;
  date: string;
}

/** Update a page's lastmod by hand when its visible content changes significantly. */
export const STATIC_ROUTES: SitemapRoute[] = [
  { path: "/", changefreq: "weekly", priority: "1.0", lastmod: "2026-12-02" },
  { path: "/services", changefreq: "monthly", priority: "0.9", lastmod: "2026-12-02" },
  { path: "/calculator", changefreq: "monthly", priority: "0.9", lastmod: "2026-11-04" },
  { path: "/work", changefreq: "monthly", priority: "0.8", lastmod: "2026-12-02" },
  { path: "/about", changefreq: "monthly", priority: "0.8", lastmod: "2026-12-02" },
  { path: "/contact", changefreq: "monthly", priority: "0.8", lastmod: "2026-12-02" },
  // The blog index takes the date of its newest article.
  { path: "/blog", changefreq: "weekly", priority: "0.7" },
  { path: "/privacy", changefreq: "yearly", priority: "0.2", lastmod: "2026-12-02" },
];

/** Routes that exist in the app but are never prerendered or listed in the sitemap. */
export const NON_PRERENDERED_ROUTES = ["/admin", "/unsubscribe"];

/** Upper bound for generated HTML files, well below the hosting's 50,000-file publish limit. */
export const MAX_PRERENDER_PAGES = 500;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function buildSitemapRoutes(posts: ArticleStamp[]): SitemapRoute[] {
  for (const p of posts) {
    if (!ISO_DATE.test(p.date)) throw new Error(`Blog post "${p.id}" has no YYYY-MM-DD date: ${p.date}`);
  }
  const newest = posts.map((p) => p.date).sort().pop();
  const fixed = STATIC_ROUTES.map((r) =>
    r.path === "/blog" ? { ...r, lastmod: newest ?? r.lastmod } : { ...r },
  );
  const articles: SitemapRoute[] = posts.map((p) => ({
    path: `/blog/${p.id}`,
    changefreq: "monthly",
    priority: "0.7",
    lastmod: p.date,
  }));
  return [...fixed, ...articles];
}

/** Reads article ids and dates from src/data/blogPosts.ts without importing its image assets. */
export function parseArticleStamps(source: string): ArticleStamp[] {
  const ids = [...source.matchAll(/^\s+id:\s*"([a-z0-9-]+)"/gm)].map((m) => m[1]);
  const dates = [...source.matchAll(/^\s+date:\s*"([^"]+)"/gm)].map((m) => m[1]);
  if (ids.length !== dates.length) {
    throw new Error(`blogPosts.ts: found ${ids.length} ids but ${dates.length} dates`);
  }
  return ids.map((id, i) => ({ id, date: dates[i] }));
}

export function renderSitemap(routes: SitemapRoute[]): string {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...routes.map((r) =>
      [
        `  <url>`,
        `    <loc>${SITE_URL}${r.path}</loc>`,
        r.lastmod ? `    <lastmod>${r.lastmod}</lastmod>` : null,
        r.changefreq ? `    <changefreq>${r.changefreq}</changefreq>` : null,
        r.priority ? `    <priority>${r.priority}</priority>` : null,
        `  </url>`,
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    `</urlset>`,
    ``,
  ].join("\n");
}

/** "/" -> "index.html", "/about" -> "about/index.html" (the hosting serves folder index files). */
export function prerenderFilePath(routePath: string): string {
  const clean = routePath.replace(/^\/+|\/+$/g, "");
  return clean ? `${clean}/index.html` : "index.html";
}
