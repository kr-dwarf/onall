import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

// The built page must open by double click (file://) and under the demo server's
// script-src 'self' policy. Browsers refuse module scripts on file://, so the
// bundle is one classic script and one stylesheet with fixed file names.
const classicScript = {
  name: 'classic-script',
  enforce: 'post',
  apply: 'build',
  transformIndexHtml: (html) =>
    html
      .replace(/<script type="module" crossorigin/g, '<script defer')
      .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"')
      .replace('</title>', '</title>\n    <link rel="icon" href="./favicon.png">'),
};

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), classicScript],
  publicDir: false,
  build: {
    outDir: '..',
    emptyOutDir: false,
    modulePreload: false,
    // Inlined CSS would be blocked by style-src 'self'.
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
        entryFileNames: 'app.js',
        assetFileNames: 'app[extname]',
      },
    },
  },
});
