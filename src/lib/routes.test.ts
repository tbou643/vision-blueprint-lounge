/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildSitemapRoutes,
  NON_PRERENDERED_ROUTES,
  parseArticleStamps,
  prerenderFilePath,
  renderSitemap,
  STATIC_ROUTES,
} from "./routes";

const articles = parseArticleStamps(
  readFileSync(new URL("../data/blogPosts.ts", import.meta.url), "utf8"),
);

test("every blog post is a prerendered sitemap route dated by its own date", () => {
  const routes = buildSitemapRoutes(articles);
  assert.ok(articles.length > 0);
  for (const a of articles) {
    const r = routes.find((x) => x.path === `/blog/${a.id}`);
    assert.ok(r, `missing /blog/${a.id}`);
    assert.equal(r.lastmod, a.date);
  }
});

test("admin and unsubscribe are never prerendered or listed", () => {
  const paths = buildSitemapRoutes(articles).map((r) => r.path);
  for (const p of NON_PRERENDERED_ROUTES) assert.ok(!paths.includes(p), p);
  assert.ok(!renderSitemap(buildSitemapRoutes(articles)).includes("/admin"));
  assert.ok(!renderSitemap(buildSitemapRoutes(articles)).includes("/unsubscribe"));
});

test("blog index lastmod is the newest article date", () => {
  const routes = buildSitemapRoutes([
    { id: "a", date: "2026-01-05" },
    { id: "b", date: "2026-03-01" },
  ]);
  assert.equal(routes.find((r) => r.path === "/blog")?.lastmod, "2026-03-01");
});

test("lastmod never comes from the clock: every value is a maintained or article date", () => {
  const allowed = new Set([
    ...STATIC_ROUTES.map((r) => r.lastmod).filter(Boolean),
    ...articles.map((a) => a.date),
  ]);
  const realNow = Date.now;
  Date.now = () => new Date("2031-07-07T12:00:00Z").getTime();
  try {
    const xml = renderSitemap(buildSitemapRoutes(articles));
    const values = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
    assert.ok(values.length > 0);
    for (const v of values) assert.ok(allowed.has(v), `unexpected lastmod ${v}`);
  } finally {
    Date.now = realNow;
  }
});

test("a post without a valid date fails instead of getting a generated one", () => {
  assert.throws(() => buildSitemapRoutes([{ id: "x", date: "soon" }]));
});

test("routes map to folder index files, which the hosting serves for /path and /path/", () => {
  assert.equal(prerenderFilePath("/"), "index.html");
  assert.equal(prerenderFilePath("/about"), "about/index.html");
  assert.equal(prerenderFilePath("/blog/calgary-solar-incentives-2026"), "blog/calgary-solar-incentives-2026/index.html");
});

test("committed public/sitemap.xml matches the shared route list", () => {
  const committed = readFileSync(new URL("../../public/sitemap.xml", import.meta.url), "utf8");
  assert.equal(committed, renderSitemap(buildSitemapRoutes(articles)));
});
