import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// GitHub Pages serves a project site under /sub-guard/. Dev keeps the root path
// so the local preview and the chat preview both work.
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/sub-guard/" : "/",
  plugins: [react(), tailwindcss()],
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
