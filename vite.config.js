import { resolve } from "node:path";
import { defineConfig } from "vite";

// Three pages: the site, and the admin panel with its sign-in page.
// The server (server/index.js) decides who may see the admin ones.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        admin: resolve(import.meta.dirname, "admin/index.html"),
        login: resolve(import.meta.dirname, "admin/login/index.html"),
      },
    },
  },
});
