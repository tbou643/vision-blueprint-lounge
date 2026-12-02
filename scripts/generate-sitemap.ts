import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import { buildSitemapRoutes, parseArticleStamps, renderSitemap } from "../src/lib/routes";

// Dev and npm-build copy in public/. The production build also rewrites dist/sitemap.xml
// from the imported article data (scripts/vite-prerender.ts), using the same route list.
const posts = parseArticleStamps(readFileSync(resolve("src/data/blogPosts.ts"), "utf8"));
const routes = buildSitemapRoutes(posts);

writeFileSync(resolve("public/sitemap.xml"), renderSitemap(routes));
console.log(`sitemap.xml written (${routes.length} entries)`);
