import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (!id.includes("node_modules")) return undefined;

          if (
            id.includes("node_modules/react/") ||
            id.includes("node_modules/react-dom/") ||
            id.includes("node_modules/react-router")
          ) {
            return "react";
          }

          if (id.includes("node_modules/@tiptap/")) {
            return "editor";
          }

          if (id.includes("node_modules/@radix-ui/")) {
            return "ui";
          }

          if (id.includes("node_modules/recharts/")) {
            return "charts";
          }

          if (id.includes("node_modules/@supabase/")) {
            return "supabase";
          }

          if (id.includes("node_modules/@tanstack/")) {
            return "tanstack";
          }

          if (id.includes("node_modules/lucide-react/")) {
            return "icons";
          }

          if (id.includes("node_modules/framer-motion/")) {
            return "motion";
          }

          if (id.includes("node_modules/react-markdown/") || id.includes("node_modules/remark-") || id.includes("node_modules/rehype-")) {
            return "markdown";
          }

          if (id.includes("node_modules/date-fns/")) {
            return "date";
          }

          return "vendor";
        },
      },
    },
  },
}));
