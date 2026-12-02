import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./index.css";

const tree = (
  <StrictMode>
    <HelmetProvider>
      <ThemeProvider defaultTheme="system" storageKey="architecture-theme">
        <App />
      </ThemeProvider>
    </HelmetProvider>
  </StrictMode>
);

// Prerendered pages (see scripts/vite-prerender.ts) carry the path they were rendered for.
// Hydrate only when it matches the current URL; the hosting serves the home page HTML for
// unknown paths, /admin and /unsubscribe, and those are rendered fresh instead.
const normalizePath = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
const container = document.getElementById("root")!;
const prerenderedPath = container.dataset.prerenderedPath;

if (
  prerenderedPath &&
  container.hasChildNodes() &&
  normalizePath(prerenderedPath) === normalizePath(window.location.pathname)
) {
  hydrateRoot(container, tree);
} else {
  container.textContent = "";
  delete container.dataset.prerenderedPath;
  createRoot(container).render(tree);
}
