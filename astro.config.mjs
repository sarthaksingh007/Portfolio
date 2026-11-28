import { defineConfig } from 'astro/config';

// The absolute site URL is only needed for the og:image tag.
// On Vercel, VERCEL_PROJECT_PRODUCTION_URL is the production domain (no protocol).
// Locally it falls back to the portfolio URL printed on the resume.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = productionHost
  ? `https://${productionHost}`
  : 'https://portfolio-eight-blush-37.vercel.app';

// https://astro.build/config
export default defineConfig({
  site,
  output: 'static',
  // Keep single spaces between inline elements (v7 defaults to JSX-style stripping).
  compressHTML: true,
  build: {
    // One page: inline the CSS so the first paint needs a single request.
    inlineStylesheets: 'always',
  },
  devToolbar: { enabled: false },
});
