import { build, type Plugin, type ResolvedConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { prerenderFilePath } from "../src/lib/routes";

type RenderResult = { html: string; head: string; status: number };
type ServerEntry = {
  render: (url: string) => RenderResult;
  routes: { path: string }[];
  sitemapXml: string;
  maxPages: number;
};

const ROOT_TAG = '<div id="root"></div>';

// Page-specific tags in index.html that each prerendered page replaces with its own SEO tags.
const STATIC_PAGE_TAGS = [
  /\s*<title>[\s\S]*?<\/title>/gi,
  /\s*<meta\s+name="description"[^>]*>/gi,
  /\s*<meta\s+name="robots"[^>]*>/gi,
  /\s*<link\s+rel="canonical"[^>]*>/gi,
  /\s*<meta\s+property="og:(title|description|url|type)"[^>]*>/gi,
  /\s*<meta\s+name="twitter:(title|description)"[^>]*>/gi,
];

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/**
 * After the client build, renders every sitemap route to static HTML in the output folder
 * (dist/about/index.html etc.) so crawlers without JavaScript get the page's head and content.
 * The browser then hydrates the same markup. /admin and /unsubscribe are never prerendered.
 */
export function prerenderPlugin(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "nullpunkt-prerender",
    apply: "build",
    enforce: "post",
    configResolved(resolved) {
      config = resolved;
    },
    async closeBundle() {
      if (config.build.ssr || process.env.SKIP_PRERENDER === "1") return;

      const root = config.root;
      const outDir = path.resolve(root, config.build.outDir);
      const ssrOutDir = path.resolve(root, "node_modules/.cache/nullpunkt-prerender");

      await build({
        configFile: false,
        root,
        mode: config.mode,
        logLevel: "warn",
        plugins: [react()],
        resolve: {
          alias: [
            {
              find: /^@\/integrations\/supabase\/client$/,
              replacement: path.resolve(root, "scripts/prerender/supabase-stub.ts"),
            },
            { find: "@", replacement: path.resolve(root, "src") },
          ],
        },
        build: {
          ssr: path.resolve(root, "src/entry-server.tsx"),
          outDir: ssrOutDir,
          emptyOutDir: true,
          minify: false,
          rollupOptions: { output: { format: "esm", entryFileNames: "entry-server.mjs" } },
        },
      });

      const entryUrl = pathToFileURL(path.join(ssrOutDir, "entry-server.mjs")).href;
      const entry = (await import(`${entryUrl}?t=${Date.now()}`)) as ServerEntry;

      if (entry.routes.length > entry.maxPages) {
        throw new Error(`Prerender: ${entry.routes.length} routes exceed the cap of ${entry.maxPages}`);
      }

      const template = readFileSync(path.join(outDir, "index.html"), "utf8");
      if (template.split(ROOT_TAG).length !== 2) {
        throw new Error(`Prerender: built index.html must contain exactly one ${ROOT_TAG}`);
      }
      let baseTemplate = template;
      for (const re of STATIC_PAGE_TAGS) baseTemplate = baseTemplate.replace(re, "");

      for (const route of entry.routes) {
        const { html, head, status } = entry.render(route.path);
        if (status !== 200) throw new Error(`Prerender: ${route.path} rendered as not found`);
        if (!/<h1[\s>]/.test(html)) throw new Error(`Prerender: ${route.path} has no <h1>`);
        if (!/<title[^>]*>[^<]+<\/title>/.test(head)) throw new Error(`Prerender: ${route.path} has no <title>`);
        if (!/rel="canonical"/.test(head)) throw new Error(`Prerender: ${route.path} has no canonical`);

        // Drop a sitewide JSON-LD block from index.html when the page ships the same entity itself.
        const withoutDuplicateLd = baseTemplate.replace(
          /\s*<script type="application\/ld\+json">\s*(\{[\s\S]*?\})\s*<\/script>/g,
          (block, json: string) => {
            const id = (JSON.parse(json) as { "@id"?: string })["@id"];
            return id && head.includes(`"@id":${JSON.stringify(id)}`) ? "" : block;
          },
        );
        const page = withoutDuplicateLd
          .replace("</head>", `${head}\n  </head>`)
          .replace(ROOT_TAG, `<div id="root" data-prerendered-path="${escapeAttr(route.path)}">${html}</div>`);

        const file = path.join(outDir, prerenderFilePath(route.path));
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, page);
      }

      writeFileSync(path.join(outDir, "sitemap.xml"), entry.sitemapXml);
      config.logger.info(`prerendered ${entry.routes.length} routes and wrote sitemap.xml`);
    },
  };
}
