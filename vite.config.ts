import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';

const configDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  return {
    // Use relative asset paths so builds work on both root domains and GitHub Pages subpaths
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // App icon only (approved «ضمانك بجيبك» logo): the PNG is stored as
      // base64 text so it can be pushed through the text-only connector.
      // Decode it over every icon slot in dist (favicon, apple-touch,
      // manifest 512/maskable) and over public/icon-512.png +
      // icon-maskable-512.png so the APK workflow's sharp step, which runs
      // after `npm run build`, generates launcher icons from the new logo.
      // v101: same approved logo also inside app (topbar/sidebar/login/splash).
      // v102: black background removed — in-app logo slots get the truly
      // transparent PNG (clean alpha, no black halo); icon slots get the
      // same logo composited on white.
      // v128: new approved logo (shield emblem WITHOUT the crossed swords).
      // logo-shield.png slots get the emblem alone; logo-full-trimmed.png
      // slots (sidebar/splash) get the full lockup — emblem + «ضماني الذكي»
      // typeset under it (assets/logo-lockup.png.b64).
      {
        name: 'app-icon-from-base64',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const b64 = fs.readFileSync(
            path.resolve(configDir, 'assets/app-icon-512.png.b64'),
            'utf8'
          );
          const png = Buffer.from(b64.replace(/\s/g, ''), 'base64');
          const logoB64 = fs.readFileSync(
            path.resolve(configDir, 'assets/logo-transparent-512.png.b64'),
            'utf8'
          );
          const logoPng = Buffer.from(logoB64.replace(/\s/g, ''), 'base64');
          const lockupB64 = fs.readFileSync(
            path.resolve(configDir, 'assets/logo-lockup.png.b64'),
            'utf8'
          );
          const lockupPng = Buffer.from(lockupB64.replace(/\s/g, ''), 'base64');
          const distDir = path.resolve(configDir, 'dist');
          for (const name of [
            'icon-512.png',
            'icon-maskable-512.png',
            'icon-192.png',
            'apple-touch-icon.png',
            'favicon-64.png',
            'favicon-32.png',
          ]) {
            fs.writeFileSync(path.join(distDir, name), png);
          }
          fs.writeFileSync(path.join(distDir, 'logo-shield.png'), logoPng);
          fs.writeFileSync(path.join(distDir, 'logo-full-trimmed.png'), lockupPng);
          for (const name of ['icon-512.png', 'icon-maskable-512.png']) {
            fs.writeFileSync(path.resolve(configDir, 'public', name), png);
          }
          fs.writeFileSync(
            path.resolve(configDir, 'public', 'logo-shield.png'),
            logoPng
          );
          fs.writeFileSync(
            path.resolve(configDir, 'public', 'logo-full-trimmed.png'),
            lockupPng
          );
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(configDir, 'dist');
          const srcAssets = path.resolve(configDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const distIndex = path.resolve(distDir, 'index.html');
          if (fs.existsSync(distIndex)) {
            const html = fs.readFileSync(distIndex, 'utf8');
            const fixedHtml = html.replace(
              /href="\.\/assets\/manifest-[^"]+\.json"/g,
              'href="./manifest.json"'
            );
            if (fixedHtml !== html) {
              fs.writeFileSync(distIndex, fixedHtml, 'utf8');
            }
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(configDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
