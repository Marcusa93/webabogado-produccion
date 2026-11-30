import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { seoPrerender } from "./vite-plugins/seoPrerender";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), seoPrerender()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    // Performance optimizations
    minify: 'esbuild', // Using esbuild (faster and included with Vite)
    target: 'esnext',
    // Remove console.log and debugger in production
    ...(mode === 'production' && {
      esbuild: {
        drop: ['console', 'debugger'],
      },
    }),
    // Code splitting for better caching
    rollupOptions: {
      output: {
        // React en su propio archivo (cambia poco: queda en caché entre deploys)
        // y three.js aparte, porque se carga tarde y solo en pantallas grandes.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler|@remix-run\/router)\//.test(id)) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/three/')) return 'three-vendor';
          return undefined;
        },
      },
    },
    // Increase chunk size warning limit
    chunkSizeWarningLimit: 1000,
    // Enable CSS code splitting
    cssCodeSplit: true,
    // Source maps only in development
    sourcemap: mode === 'development',
  },
  // Optimize dependencies
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom'],
    exclude: ['three'], // Lazy load Three.js
  },
}));
