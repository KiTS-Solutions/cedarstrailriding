// @ts-check
import { defineConfig, fontProviders } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  // Production defaults; the GitHub Pages demo build overrides both (see
  // .github/workflows/pages.yml). SITE_BASE is the URL sub-path, e.g. "/cedarstrailriding".
  site: process.env.SITE_ORIGIN ?? 'https://cedarstrailriding.com',
  base: process.env.SITE_BASE ?? '/',

  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'ar', 'fr'],
    routing: {
      prefixDefaultLocale: false,
    },
  },

  // Self-hosted at build time (Astro Fonts API): files are downloaded, served from our own
  // origin and paired with metric-matched fallbacks so the swap doesn't shift layout.
  // Latin pages: Fraunces (display) + Inter (body). Arabic: El Messiri (display) + IBM Plex
  // Sans Arabic (body). Each page preloads only its own script's faces (BaseLayout.astro).
  fonts: [
    {
      name: 'Fraunces',
      cssVariable: '--font-fraunces',
      provider: fontProviders.google(),
      weights: ['400 700'],
      styles: ['normal', 'italic'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['Georgia', 'serif'],
    },
    {
      name: 'Inter',
      cssVariable: '--font-inter',
      provider: fontProviders.google(),
      weights: ['400 700'],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
    {
      name: 'El Messiri',
      cssVariable: '--font-el-messiri',
      provider: fontProviders.google(),
      weights: ['400 700'],
      styles: ['normal'],
      subsets: ['arabic', 'latin'],
      fallbacks: ['serif'],
    },
    {
      name: 'IBM Plex Sans Arabic',
      cssVariable: '--font-plex-arabic',
      provider: fontProviders.google(),
      // No 700: only two small uppercase hero labels asked for it, and the browser renders them in
      // 600 instead of fetching two more files (Arabic + Latin subsets) on /ar/.
      weights: [400, 500, 600],
      styles: ['normal'],
      subsets: ['arabic', 'latin'],
      fallbacks: ['sans-serif'],
    },
    // The "Ride with us" look (homepage first, then every page): src/styles/ride.css.
    {
      name: 'Sofia Sans Extra Condensed',
      cssVariable: '--font-sofia-cond',
      provider: fontProviders.google(),
      weights: [900],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['Impact', 'sans-serif'],
    },
    {
      name: 'Sofia Sans',
      cssVariable: '--font-sofia',
      provider: fontProviders.google(),
      weights: ['400 700'],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
    {
      name: 'Lalezar',
      cssVariable: '--font-lalezar',
      provider: fontProviders.google(),
      weights: [400],
      styles: ['normal'],
      subsets: ['arabic', 'latin'],
      fallbacks: ['sans-serif'],
    },
  ],

  vite: {
    plugins: [tailwindcss()],
  },

  // 404 pages are noindex and must stay out of the sitemap.
  integrations: [sitemap({ filter: (page) => !/\/404\/?$/.test(new URL(page).pathname) })],
});