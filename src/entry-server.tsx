import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { HelmetProvider, type HelmetServerState } from "react-helmet-async";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AppProviders, AppRoutes } from "./App";
import { blogPosts } from "@/data/blogPosts";
import { buildSitemapRoutes, MAX_PRERENDER_PAGES, renderSitemap } from "@/lib/routes";

// Build-time only: rendered by scripts/vite-prerender.ts, never shipped to the browser.
export const routes = buildSitemapRoutes(blogPosts.map((p) => ({ id: p.id, date: p.date })));
export const sitemapXml = renderSitemap(routes);
export const maxPages = MAX_PRERENDER_PAGES;

export function render(url: string) {
  const helmetContext: { helmet?: HelmetServerState | null } = {};
  const html = renderToString(
    <StrictMode>
      <HelmetProvider context={helmetContext}>
        <ThemeProvider defaultTheme="system" storageKey="architecture-theme">
          <AppProviders>
            <StaticRouter location={url}>
              <AppRoutes />
            </StaticRouter>
          </AppProviders>
        </ThemeProvider>
      </HelmetProvider>
    </StrictMode>,
  );
  const h = helmetContext.helmet;
  const head = h
    ? [h.title, h.meta, h.link, h.script].map((part) => part.toString()).filter(Boolean).join("\n    ")
    : "";
  // NotFound and missing blog posts mark themselves noindex; never ship those as real pages.
  const status = /name="robots" content="noindex/.test(head) ? 404 : 200;
  return { html, head, status };
}
