# Project rules

- Keep the summer launch teaser off the homepage after launch; its embedded film end card describes a future summer launch and cannot be corrected with surrounding copy alone.
- Launch-copy updates must preserve contact submission, analytics identifiers and pricing calculations; a change in operational status does not imply changes to these flows.
- Public sizing tools expose only sizing via system-sizing; legacy pricing calculations remain internal until the owner approves a viable price.
- Agent-facing solar estimates use the same public sizing projection as the visible calculator, not the retired cost-analysis response.
- Share dated municipal financing facts through solar-facts; do not represent financing as a rebate or approval.
- Generate sitemap article routes from the article data, not a separate maintained slug list; removed posts receive per-route noindex in this SPA.
- src/lib/routes.ts is the single list of indexable routes for both the sitemap and prerendering; a new public page is added there, /admin and /unsubscribe never are.
- Sitemap lastmod comes only from the maintained per-page date in routes.ts or an article's own date, never from build time; bump a page's date when its visible content changes significantly.
- Every sitemap route is prerendered at build time (scripts/vite-prerender.ts, run from the Vite build) to <path>/index.html, because the hosting serves folder index files for /path and /path/ and falls back to the home HTML (status 200) for everything else.
- The browser hydrates only when #root's data-prerendered-path matches the URL, otherwise renders fresh; App.tsx exports AppProviders/AppRoutes so browser and prerender render the same tree.
- Code that runs during render must not touch window, localStorage or the database client (stubbed during prerender); browser-only work belongs in effects.
- Business structured data lives once in src/lib/schema.ts and is reused by every page; index.html keeps a verbatim copy that a test compares, so the listing never drifts.
- Writes to portfolio projects and the project-images bucket are admin-only (has_role admin); public visitors only read, so anonymous callers cannot alter site content.
- Edge functions that spend money (paid AI calls) require a signed-in admin checked in code; nothing public may trigger paid calls.
- Site-visit requests are written only by the join-waitlist function (validated, service role); visitors have no direct insert on waitlist_signups.
- send-transactional-email accepts only callers presenting the service role or a secret key (Authorization or apikey header), because the gateway's JWT check also lets the public key through.
- Every admin CSV export goes through src/lib/csv.ts, which neutralizes spreadsheet formula prefixes in visitor-supplied values.
- Edge function logs never contain recipient email addresses or unsubscribe tokens.
