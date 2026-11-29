import { defineConfig, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";

/**
 * `vite build --mode preview` (see `build:preview`) marks every page noindex.
 * Used for test previews on a separate hostname; the production build
 * (`vite build`) never gets this tag. The nginx X-Robots-Tag header for
 * previews is added in the Dockerfile (NOINDEX build arg).
 */
function noindexInPreview(mode: string): Plugin {
  return {
    name: "qxp-noindex-preview",
    transformIndexHtml(html) {
      if (mode !== "preview") return html;
      return html.replace(
        "<head>",
        '<head>\n    <meta name="robots" content="noindex, nofollow, noarchive" />',
      );
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [tailwindcss(), noindexInPreview(mode)],
  server: {
    host: true,
    proxy: {
      "/api/kick": {
        target: "https://kick.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/kick/, "/api/v2"),
        secure: true,
      },
    },
  },
  build: {
    target: "es2020",
    assetsInlineLimit: 0,
    rollupOptions: {
      // Multi-page: every page shares the design system, audio engine and
      // effects via src/boot.ts. Bare-string paths (relative to root) avoid
      // resolve()/__dirname — there is no @types/node and vite.config.ts is in
      // tsconfig include, so node APIs would fail tsc.
      input: {
        main: "index.html",
        explore: "explore/index.html",
        portfolio: "portfolio/index.html",
        privacy: "privacy/index.html",
      },
    },
  },
}));
