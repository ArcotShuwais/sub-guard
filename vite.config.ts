import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// GitHub Pages serves a project site under /sub-guard/. Dev keeps the root path
// so the local preview and the chat preview both work.
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/sub-guard/" : "/",
  plugins: [
    react(),
    tailwindcss(),
    {
      // The dev server injects an inline React refresh script. Allow it in dev
      // only: the built page keeps the strict policy from index.html.
      name: "dev-csp-inline-script",
      apply: "serve",
      transformIndexHtml(html) {
        return html.replace("script-src 'self';", "script-src 'self' 'unsafe-inline';");
      },
    },
  ],
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    // The preview proxy adds its own host name through the environment.
    allowedHosts: [],
  },
  preview: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
  },
}));
