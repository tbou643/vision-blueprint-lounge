# Prerendering für nullpunkt.ca (statisches HTML pro Seite)

## Kurzantwort: was das Hosting kann (Stand heute, live geprüft)

- Jede Seitenadresse ohne Dateiendung bekommt dieselbe Startseiten-HTML mit Status 200: `/about`, `/about/`, `/does-not-exist`, `/email/` und `/index.html` liefern alle die identische Datei (4.140 Bytes, Startseiten-Titel).
- Einen echten Status 404 gibt es nur für Adressen, die wie eine Datei aussehen (`/nope.png` liefert 404). Für unbekannte Seiten gibt es keinen 404 und keine eigene 404-Datei. Lovable unterstützt weder `_redirects` noch `_headers` oder andere Konfigurationsdateien fürs Hosting.
- Ob das Hosting eine vorgerenderte Datei wie `about/index.html` oder `about.html` für `/about` ausliefert, statt auf die Startseite zurückzufallen, steht nicht in Lovables Doku und lässt sich nicht testen, solange keine solche Datei veröffentlicht ist. Laut Doku liefert das Hosting „echte Dateien“ zuerst aus, aber es ist nicht beschrieben, wie Seitenadressen auf Ordner oder `.html`-Dateien abgebildet werden.

Daraus folgt:
1. Prerendering ist nur machbar, wenn ein kleiner Test (Schritt 1) zeigt, dass das Hosting Dateien pro Seite ausliefert. Fällt der Test negativ aus, wird nichts weiter gebaut.
2. Ein echter HTTP-404 für unbekannte Adressen ist auf diesem Hosting nicht möglich.
3. Auch die zweite Option für die Ersatzseite (noindex, kein Startseiten-Canonical) ist nicht möglich: Die Ersatzseite ist dieselbe `index.html`, die auch `/` ausliefert. Bekäme sie noindex oder verlöre sie den Canonical, würde die Startseite selbst aus Google fallen. Unbekannte Adressen zeigen Crawlern ohne JavaScript also weiterhin die Startseiten-Metadaten. Erst wenn JavaScript läuft (bei Googlebot ja), setzt die 404-Seite noindex und entfernt den Startseiten-Canonical (siehe Schritt 4).

Server-Rendering pro Anfrage, die Voraussetzung für einen echten 404-Status, gibt es nur über die Umstellung auf Lovables neueres Template (im Chat „/“ eingeben und „Migrate to TanStack Start“ wählen; [was die Umstellung bringt](https://lovable.dev/blog/building-apps-using-tanstack-start)).

## Vorgeschlagener Ansatz

Build-Zeit-Rendering mit React selbst (`renderToString`), kein Headless-Browser: Beim Build wird jede Seite aus der Sitemap einmal auf dem Server gerendert und als eigene HTML-Datei gespeichert, mit seitenspezifischem Head (aus der bestehenden SEO-Komponente), JSON-LD und dem sichtbaren Text. Im Browser übernimmt React danach dieselbe Seite (Hydration). Bots und Browser bekommen dieselbe Datei, ohne Unterscheidung nach User-Agent.

## Schritte

1. **Hosting-Test (Bedingung für alles Weitere).** Zwei Test-Dateien ausliefern (eine im Ordner-Stil und eine flache `.html`-Datei, jeweils mit eindeutigem Titel). Auf der Vorschau- bzw. Live-Adresse ohne JavaScript prüfen: mit und ohne Schrägstrich am Ende, plus ob unbekannte Adressen weiter auf `index.html` zurückfallen. Ergebnis:
   - Ordner-Stil funktioniert: Seiten werden als `about/index.html` erzeugt.
   - Nur flache Datei funktioniert: `about.html`.
   - Keins von beiden: Abbruch und Rückmeldung an Dich. Prerendering ist dann auf diesem Hosting nicht möglich. Danach werden die Test-Dateien entfernt.
2. **Render-Einstieg für den Server.** Eine Server-Variante des App-Baums (gleiche Routen, `StaticRouter` statt `BrowserRouter`, HelmetProvider mit Kontext) rendert pro Seite Body und Head-Tags.
3. **Prerender-Schritt im Vite-Build.** Ein Build-Plugin läuft nach dem normalen Client-Build: Es baut den Server-Einstieg und rendert jede Seite der Sitemap. Dann schreibt es die HTML-Datei aus der gebauten `index.html` mit den ersetzten Head-Tags und dem gefüllten `<div id="root">`. `/admin` und `/unsubscribe` werden ausgelassen und bleiben über die Ersatzseite plus noindex der Komponente abgedeckt. Die Seitenzahl ist per Konstante begrenzt.
4. **Hydration und Ersatzseite.** Der Root trägt die vorgerenderte Adresse. Stimmt sie mit der aktuellen Adresse überein, übernimmt React die Seite per Hydration. Sonst (unbekannte Adressen, `/admin`, `/unsubscribe`, die alle die Startseiten-HTML bekommen) wird der Inhalt verworfen und normal gerendert. Die vorgerenderten Head-Tags sind als von Helmet verwaltet markiert. Die 404-Seite ersetzt sie dadurch im Browser vollständig: noindex und kein Startseiten-Canonical.
5. **Sitemap mit `<lastmod>`.** Die Sitemap-Erzeugung läuft im selben Build-Schritt und nutzt dieselbe Seitenliste wie das Prerendering. `lastmod` nur aus seitenspezifischen Daten, nie aus dem Build-Datum:
   - Blogartikel: das `date`-Feld aus den Artikeldaten (aktuell 2026-11-04).
   - Blog-Übersicht: das neueste Artikeldatum.
   - Feste Seiten: ein gepflegtes Datum pro Seite in der Seitenliste, beginnend mit der letzten echten Inhaltsänderung: `/`, `/about`, `/services`, `/work`, `/contact` und `/privacy` am 2026-12-02, `/calculator` am 2026-11-04.
6. **Prüfen.** Gebaute Dateien und Vorschau ohne JavaScript für jede Seite abrufen: Titel, Description, Canonical, og:title, og:description, og:url, JSON-LD und H1 sind im HTML. Im Browser prüfen: keine Hydration-Fehler, Kontaktformular sendet, Analytics-Events kommen an, MCP-Endpunkt antwortet, Sitemap ist vollständig. Nach dem Veröffentlichen dieselbe Prüfung auf nullpunkt.ca.

## Was nicht geht oder offen bleibt

- Echter 404-Status für unbekannte Seiten: auf diesem Hosting nicht möglich.
- Ersatzseite mit noindex und ohne Startseiten-Canonical: nicht möglich, ohne die Startseite zu beschädigen (siehe oben). Abgedeckt wird das nur für Crawler, die JavaScript ausführen.
- Linkvorschauen (WhatsApp, LinkedIn, Facebook) zeigen frühestens nach Veröffentlichung und erneutem Abruf durch die Plattform die neuen Daten.

## Technische Details

- Neue Dateien: `src/entry-server.tsx` (Rendering mit StaticRouter und Helmet-Kontext), `scripts/prerender.ts` oder ein Vite-Plugin in `scripts/vite-prerender.ts`, eine gemeinsame Seitenliste (z. B. `src/lib/routes.ts`: Pfad, changefreq, priority, lastmod) für Sitemap und Prerender.
- `src/App.tsx`: Routen-Baum als Komponente ohne Router exportieren. `BrowserRouter` bleibt der einzige Router im Browser; `StaticRouter` gibt es nur im Server-Einstieg.
- `src/main.tsx`: `hydrateRoot`, wenn `#root[data-prerendered-path]` gleich `location.pathname` ist, sonst `createRoot` nach Leeren des Roots.
- Ausgeführt wird das Ganze im `closeBundle` des Client-Builds, nicht nur über das npm-Hook `prebuild`. So läuft es auch dann, wenn die Veröffentlichungs-Pipeline nur `vite build` aufruft. `mcpPlugin()` bleibt in der Client-Konfiguration; der Server-Build bekommt eine eigene, schlanke Konfiguration ohne `componentTagger` und ohne MCP. Nach dem Build wird geprüft, dass die MCP-Ausgabe in `dist` unverändert ist.
- Code, der den Browser braucht, beim Rendern absichern (Effekte laufen auf dem Server nicht, nur Zugriffe während des Renderns oder beim Laden der Module zählen): `ThemeProvider` (localStorage, System-Theme), `Hero` (Video und matchMedia), `use-mobile`, `PrivacyNotice`, `WaitlistForm`, `src/lib/analytics.ts`. Der automatisch erzeugte Datenbank-Client wird nicht angefasst. Im Server-Build wird er nur per Alias durch einen leeren Stub ersetzt.
- Hydration-Abweichungen vermeiden: Der erste Render muss auf Server und Client identisch sein; was vom Browser abhängt, wird erst im Effekt gesetzt.
- Die statischen Seitentags in `index.html` werden durch die gerenderten Helmet-Tags (`data-rh="true"`) ersetzt, damit pro Datei genau ein Satz Title, Canonical und og-Tags vorhanden ist. Das LocalBusiness-JSON-LD bleibt identisch zu `src/lib/schema.ts`. Der bestehende Test wird auf die erzeugten Dateien erweitert.
- Tests (bestehender `tsx --test`-Runner): Prerender-Liste ist gleich den Sitemap-Einträgen; `/admin` und `/unsubscribe` sind nicht enthalten; jeder Artikel aus `blogPosts.ts` ist enthalten; kein `lastmod` entspricht dem Build-Datum, sondern der gepflegten bzw. Artikel-Quelle.
- Ausgabeumfang: aktuell 9 Seiten, Obergrenze `MAX_PRERENDER_PAGES = 500`.
- AGENTS.md bekommt Regeln zu gemeinsamer Seitenliste, Prerender-Schritt und lastmod-Quelle.
